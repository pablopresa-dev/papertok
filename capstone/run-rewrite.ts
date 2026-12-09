/**
 * Capstone evaluation harness for PaperTok's "Read in plain words" rewrite.
 *
 * It calls the Worker's own exported route handler, `handlePaperRewrite`, so the
 * prompt, the model request, the text extraction, the streaming parser, the
 * cache and the quota refunds are the production code at the checked-out commit.
 * Only three things are replaced, and each is recorded in the trace:
 *   - Firebase identity: seeded into the identity cache, as the Worker's tests do.
 *   - The KV cache and the quota ledger: in-memory doubles, so every run calls the
 *     model and refunds can be counted.
 *   - Optional local PDFs: a case may map its arXiv-shaped URL to a file under
 *     capstone/fixtures (used only for the synthetic probe documents).
 * Workers AI's `toMarkdown` runs remotely through wrangler's platform proxy, the
 * same conversion production uses.
 *
 * Usage: node capstone/run-rewrite.ts <cases.json> <variant-label> [caseId ...]
 * Secrets are read from .dev.vars and never written to the trace.
 */
import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import path from 'node:path';

import { handlePaperRewrite, REWRITE_PROMPT_VERSION } from '../worker/ai-rewrite.ts';
import { extractPaperText } from '../worker/paper-text.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const [casesFile, variant = 'baseline', ...onlyIds] = process.argv.slice(2);
if (!casesFile) throw new Error('usage: node capstone/run-rewrite.ts <cases.json> <variant> [caseId ...]');

type Case = {
  id: string; title: string; pdfUrl: string; level: string;
  doi?: string; year?: number; localPdf?: string;
  // Per-case overrides of the Worker configuration (e.g. a broken key for a probe).
  env?: Record<string, string>;
  noExtraction?: boolean;
};

function readDevVars() {
  const file = path.join(ROOT, '.dev.vars');
  const vars: Record<string, string> = {};
  if (!existsSync(file)) return vars;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/.exec(line.trim());
    if (match) vars[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return vars;
}

function wranglerVar(name: string) {
  const toml = readFileSync(path.join(ROOT, 'wrangler.toml'), 'utf8');
  return new RegExp(`^${name}\\s*=\\s*"([^"]*)"`, 'm').exec(toml)?.[1] ?? '';
}

const secrets = readDevVars();
const commit = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim();
const dirty = execSync('git status --porcelain -- worker src', { cwd: ROOT }).toString().trim() !== '';

// Workers AI binding for toMarkdown, through wrangler (uses the wrangler login).
async function workersAI() {
  if (process.env.CAPSTONE_EXTRACTION === 'none') return { ai: undefined, dispose: async () => {} };
  try {
    const { getPlatformProxy } = await import('wrangler');
    const proxy = await getPlatformProxy({ configPath: path.join(ROOT, 'wrangler.toml'), remoteBindings: true } as never);
    return { ai: (proxy.env as Record<string, unknown>).AI as never, dispose: () => proxy.dispose() };
  } catch (error) {
    // Fail loudly: a run without the binding silently takes the product's
    // send-the-whole-PDF fallback (found in run N1r3 on 2026-12-09).
    throw new Error(`Workers AI proxy unavailable: ${(error as Error).message}`, { cause: error });
  }
}

const sha = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 16);
const clip = (value: string, head = 1500, tail = 600) => (value.length <= head + tail + 20
  ? value
  : `${value.slice(0, head)}\n…[${value.length - head - tail} chars omitted]…\n${value.slice(-tail)}`);

/** Numbers in a text, normalized: "1,200" → "1200", "3.0" kept, years kept. */
export function numbersIn(text: string) {
  return [...text.matchAll(/(?<![\w.])\d{1,3}(?:,\d{3})+(?:\.\d+)?|(?<![\w.])\d+(?:\.\d+)?/g)]
    .map(match => match[0].replace(/,/g, ''));
}

const sharedKv = new Map<string, string>();

async function runCase(testCase: Case, ai: unknown) {
  const runId = `${variant}-${testCase.id}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const trace: Record<string, unknown> = {
    runId, caseId: testCase.id, variant, commit, dirtyWorkerTree: dirty,
    promptVersion: REWRITE_PROMPT_VERSION, level: testCase.level,
    paper: { title: testCase.title, pdfUrl: testCase.pdfUrl, doi: testCase.doi, localPdf: testCase.localPdf },
    startedAt: new Date().toISOString(),
  };
  const modelCalls: Array<Record<string, unknown>> = [];
  const productLogs: unknown[] = [];
  const ledger = { reserve: 0, release: 0 };
  // CAPSTONE_SHARED_KV keeps the cache across the cases of one process (repeat-request probe).
  const kv = process.env.CAPSTONE_SHARED_KV ? sharedKv : new Map<string, string>();
  let pdfBytesForCheck: Uint8Array | null = null;

  const originalFetch = globalThis.fetch;
  const originalInfo = console.info;
  const originalWarn = console.warn;
  const capture = (level: string) => (label: string, payload?: string) => {
    if (String(label).startsWith('AI rewrite')) {
      try { productLogs.push({ level, label, ...JSON.parse(payload ?? '{}') }); } catch { productLogs.push({ level, label, payload }); }
    }
  };
  console.info = capture('info');
  console.warn = capture('warn');
  (globalThis as Record<string, unknown>).caches = {
    default: {
      match: async (request: Request) => (String(request.url).includes('/auth/')
        ? new Response(JSON.stringify({ uid: 'capstone-eval' }), { headers: { 'content-type': 'application/json' } })
        : null),
      put: async () => undefined,
    },
  };

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (testCase.localPdf && url === testCase.pdfUrl) {
      const bytes = readFileSync(path.join(ROOT, 'capstone', 'fixtures', testCase.localPdf));
      pdfBytesForCheck = bytes;
      return new Response(bytes, { headers: { 'content-type': 'application/pdf' } });
    }
    if (!url.includes('api.anthropic.com')) {
      const response = await originalFetch(input, init);
      if (url === testCase.pdfUrl || url.includes('arxiv.org/pdf') || url.includes('europepmc') || url.includes('ncbi')) {
        const copy = response.clone();
        copy.arrayBuffer().then(buffer => { if (!pdfBytesForCheck) pdfBytesForCheck = new Uint8Array(buffer); }).catch(() => {});
      }
      return response;
    }
    // The model call: record what was sent and what came back.
    const started = Date.now();
    const body = JSON.parse(String(init?.body ?? (input instanceof Request ? await input.clone().text() : '{}')));
    const content = body.messages?.[0]?.content;
    const parts = Array.isArray(content) ? content : [{ type: 'text', text: String(content ?? '') }];
    const userText = parts.filter((part: { type: string }) => part.type === 'text').map((part: { text: string }) => part.text).join('\n');
    const call: Record<string, unknown> = {
      url: url.replace(/\?.*$/, ''),
      model: body.model,
      maxTokens: body.max_tokens,
      thinking: body.thinking,
      outputConfig: body.output_config,
      system: body.system,
      userPartTypes: parts.map((part: { type: string }) => part.type),
      userTextChars: userText.length,
      userTextSha: sha(userText),
      userTextClipped: clip(userText),
      paperTruncatedNotice: userText.includes('The extracted text was cut short'),
    };
    modelCalls.push(call);
    let response: Response;
    try {
      response = await originalFetch(input, init);
    } catch (error) {
      call.networkError = String(error);
      throw error;
    }
    call.status = response.status;
    if (!response.ok || !response.body) {
      call.errorBody = (await response.clone().text()).slice(0, 600);
      return response;
    }
    const [forProduct, forTrace] = response.body.tee();
    (async () => {
      const text = await new Response(forTrace).text();
      const usage: Record<string, unknown> = {};
      let stopReason = '';
      let thinkingChars = 0;
      for (const line of text.split('\n')) {
        if (!line.startsWith('data:')) continue;
        try {
          const event = JSON.parse(line.slice(5));
          if (event.type === 'message_start') Object.assign(usage, event.message?.usage, { servedModel: event.message?.model });
          if (event.type === 'message_delta') { Object.assign(usage, event.usage); stopReason = event.delta?.stop_reason ?? stopReason; }
          if (event.type === 'content_block_delta' && event.delta?.type === 'thinking_delta') thinkingChars += String(event.delta.thinking ?? '').length;
        } catch { /* keep-alive or partial line */ }
      }
      call.usage = usage;
      call.stopReason = stopReason;
      call.thinkingChars = thinkingChars;
      call.latencyMs = Date.now() - started;
    })().catch(error => { call.traceError = String(error); });
    return new Response(forProduct, { status: response.status, headers: response.headers });
  }) as typeof fetch;

  const env = {
    AI_PROVIDER: wranglerVar('AI_PROVIDER'),
    ANTHROPIC_MODEL: wranglerVar('ANTHROPIC_MODEL'),
    AI_DAILY_USER_LIMIT: '1000',
    AI_DAILY_GLOBAL_LIMIT: '1000',
    FIREBASE_WEB_API_KEY: 'capstone-not-used',
    ANTHROPIC_API_KEY: secrets.ANTHROPIC_API_KEY,
    ...(testCase.noExtraction ? {} : { AI: ai }),
    AI_REWRITE_STORE: {
      get: async (key: string, options?: { type?: string }) => {
        const value = kv.get(key);
        return value === undefined ? null : options?.type === 'json' ? JSON.parse(value) : value;
      },
      put: async (key: string, value: string) => { kv.set(key, value); },
    },
    REQUEST_QUOTA_LEDGER: {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, options: RequestInit) => {
          const { action } = JSON.parse(String(options.body));
          if (action === 'reserve') ledger.reserve += 1;
          if (action === 'release') ledger.release += 1;
          return new Response(JSON.stringify({ accepted: true, remaining: 999 }));
        },
      }),
    },
    ...testCase.env,
  };
  trace.config = { provider: env.AI_PROVIDER, model: env.ANTHROPIC_MODEL, extraction: env.AI ? 'workers-ai-remote' : 'none', overrides: Object.keys(testCase.env ?? {}) };

  const request = new Request('https://capstone.local/ai/rewrite', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer capstone' },
    body: JSON.stringify({
      paper: { title: testCase.title, pdfUrl: testCase.pdfUrl, doi: testCase.doi, year: testCase.year },
      level: testCase.level,
      language: 'en',
    }),
  });

  const started = Date.now();
  const events: Array<Record<string, unknown>> = [];
  try {
    const response = await handlePaperRewrite(request, env as never);
    trace.httpStatus = response.status;
    const text = await response.text();
    for (const line of text.split('\n').filter(Boolean)) {
      try { events.push(JSON.parse(line)); } catch { events.push({ unparsed: line.slice(0, 200) }); }
    }
  } catch (error) {
    const err = error as { code?: string; status?: number; message?: string };
    trace.thrown = { code: err.code, status: err.status, message: err.message };
  }
  // Let the producer finish its summary log line and the trace tee settle.
  for (let i = 0; i < 40 && (productLogs.length === 0 || modelCalls.some(call => call.status === 200 && !call.usage)); i += 1) {
    await new Promise(resolve => { setTimeout(resolve, 100); });
  }
  globalThis.fetch = originalFetch;
  console.info = originalInfo;
  console.warn = originalWarn;

  const sections = events.filter(event => event.type === 'section');
  const outputText = sections.map(section => [section.heading, ...((section.paragraphs as string[]) ?? [])].join('\n')).join('\n\n');

  // Source text for the numeric check: the same conversion the product ran.
  let sourceText = '';
  let sourceTruncated = false;
  let checkExtractor = 'none';
  if (pdfBytesForCheck && ai) {
    const extracted = await extractPaperText({ AI: ai } as never, new Uint8Array(pdfBytesForCheck) as never);
    sourceText = extracted.text;
    sourceTruncated = extracted.truncated;
    checkExtractor = 'workers-ai';
  } else if (pdfBytesForCheck) {
    // No Workers AI here: the model read the PDF itself, so the check reads it with pdf.js.
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(pdfBytesForCheck), isEvalSupported: false }).promise;
    const pageTexts: string[] = [];
    for (let page = 1; page <= doc.numPages; page += 1) {
      const content = await (await doc.getPage(page)).getTextContent();
      pageTexts.push(content.items.map(item => ('str' in item ? item.str : '')).join(' '));
    }
    sourceText = pageTexts.join('\n');
    checkExtractor = 'pdfjs-local';
  }
  const sourceNumbers = new Set(numbersIn(sourceText));
  const outputNumbers = numbersIn(outputText);
  const unsupported = sourceText ? [...new Set(outputNumbers.filter(number => !sourceNumbers.has(number)))] : null;

  Object.assign(trace, {
    durationMs: Date.now() - started,
    modelCalls,
    productLog: productLogs,
    quotaLedger: ledger,
    events: events.map(event => (event.type === 'section'
      ? { type: 'section', index: event.index, kind: event.kind, heading: event.heading, originalHeading: event.originalHeading, paragraphs: (event.paragraphs as string[])?.length, highlights: (event.highlights as unknown[])?.length }
      : event)),
    output: { sections: sections.length, chars: outputText.length, words: outputText.split(/\s+/).filter(Boolean).length },
    numericCheck: {
      extractor: checkExtractor,
      sourceChars: sourceText.length,
      sourceTruncated,
      outputNumbers: outputNumbers.length,
      unsupported,
    },
  });

  const outDir = path.join(ROOT, 'capstone', 'runs', variant);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, `${testCase.id}.output.md`), sections.map(section => `## ${section.heading} (${section.kind}; original: ${section.originalHeading || '—'})\n\n${((section.paragraphs as string[]) ?? []).join('\n\n')}`).join('\n\n'));
  if (sourceText) writeFileSync(path.join(outDir, `${testCase.id}.source.txt`), sourceText);
  writeFileSync(path.join(outDir, `${testCase.id}.trace.json`), JSON.stringify(trace, null, 2));
  appendFileSync(path.join(ROOT, 'capstone', 'runs', 'traces.jsonl'), `${JSON.stringify(trace)}\n`);
  const usage = (modelCalls.at(-1)?.usage ?? {}) as Record<string, number>;
  console.log(`${testCase.id} [${variant}] status=${trace.httpStatus ?? (trace.thrown && JSON.stringify(trace.thrown))} sections=${sections.length} in=${usage.input_tokens ?? '?'} out=${usage.output_tokens ?? '?'} unsupportedNumbers=${unsupported ? unsupported.length : 'n/a'} ${Math.round((Date.now() - started) / 1000)}s`);
}

const cases: Case[] = JSON.parse(readFileSync(path.resolve(casesFile), 'utf8'));
const selected = onlyIds.length ? cases.filter(testCase => onlyIds.includes(testCase.id)) : cases;
const { ai, dispose } = await workersAI();
// One at a time: the fetch and console doubles are process-wide.
for (const testCase of selected) await runCase(testCase, ai);
await dispose();
