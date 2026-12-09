/**
 * Deterministic faithfulness check: every number the rewrite states must occur
 * in the text the model was given (the same Workers AI extraction).
 * A number counts as supported when the source contains it with no digit
 * directly before or after (extraction glues tokens: "= 4000.5.4 Regularization").
 * Thousands separators are ignored on both sides. Section headings are skipped:
 * only the rewritten headings and paragraphs are checked.
 *
 * Usage: node capstone/check-numbers.ts <variant> [caseId ...]  → prints JSON lines
 */
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, 'runs');
const [variant = 'baseline', ...only] = process.argv.slice(2);
const dir = path.join(ROOT, variant);
const ids = only.length ? only : readdirSync(dir).filter(file => file.endsWith('.output.md')).map(file => file.replace('.output.md', ''));

const stripCommas = (text: string) => text.replace(/(\d),(?=\d{3}\b)/g, '$1');
// "22500" in a rewrite is supported by "22 500" (thin or plain space) in the source.
// Done per number, not by joining the source, which would merge table columns.
const spaced = (number: string) => {
  const [whole, fraction] = number.split('.');
  if (whole.length < 4) return null;
  const groups = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '[\\s\\u00a0\\u2009\\u202f]');
  return `${groups}${fraction ? `\\.${fraction}` : ''}`;
};
const numbersIn = (text: string) => [...stripCommas(text).matchAll(/(?<![\w.])\d+(?:\.\d+)?/g)].map(match => match[0]);

const results = [];
for (const id of ids) {
  const sourceFile = path.join(dir, `${id}.source.txt`);
  const output = readFileSync(path.join(dir, `${id}.output.md`), 'utf8')
    // Drop the "(kind; original: …)" annotation the harness adds to each heading.
    .replace(/^## (.*) \([a-z]+; original: .*\)$/gm, '## $1');
  if (!existsSync(sourceFile)) { results.push({ id, variant, checked: false }); continue; }
  const source = stripCommas(readFileSync(sourceFile, 'utf8'));
  const found = numbersIn(output);
  const present = (pattern: string) => new RegExp(`(?<!\\d)${pattern}(?!\\d)`).test(source);
  const unsupported = [...new Set(found)].filter(number => !present(number.replace('.', '\\.')) && !(spaced(number) && present(spaced(number)!)));
  const contexts = Object.fromEntries(unsupported.map(number => {
    const at = stripCommas(output).search(new RegExp(`(?<![\\w.])${number.replace('.', '\\.')}(?![\\d])`));
    return [number, stripCommas(output).slice(Math.max(0, at - 70), at + 50).replace(/\s+/g, ' ')];
  }));
  results.push({ id, variant, checked: true, numbers: found.length, distinct: new Set(found).size, unsupported, contexts });
}
writeFileSync(path.join(dir, 'numeric-check.json'), JSON.stringify(results, null, 2));
for (const result of results) console.log(JSON.stringify(result));
