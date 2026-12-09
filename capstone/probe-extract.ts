// Checks that Workers AI toMarkdown is reachable through wrangler (no model call).
import path from 'node:path';
import { extractPaperText } from '../worker/paper-text.ts';
const { getPlatformProxy } = await import('wrangler');
const proxy = await getPlatformProxy({ configPath: path.resolve(import.meta.dirname, '..', 'wrangler.toml'), remoteBindings: true } as never);
const url = process.argv[2] ?? 'https://arxiv.org/pdf/1706.03762';
const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
const t = Date.now();
const result = await extractPaperText(proxy.env as never, bytes as never);
console.log(JSON.stringify({ url, pdfBytes: bytes.length, ms: Date.now() - t, chars: result.text.length, truncated: result.truncated, reason: result.reason, head: result.text.slice(0, 200) }));
await proxy.dispose();
