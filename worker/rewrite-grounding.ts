import type { RewriteSection } from '../src/models/rewrite.ts';

/**
 * Numbers a rewrite states that the text the model was given does not contain.
 *
 * The prompt already forbids outside knowledge, and the model still added a
 * unit conversion ("3.26 million light-years") to two of three beginner
 * rewrites of the same paper (capstone evaluation, 2026-12-09). A number is
 * the one kind of claim a program can check without a model: it must appear
 * in the source with no digit directly before or after it. Thousands
 * separators (comma, plain or thin space) are accepted for the same digits.
 * Headings as printed in the paper ("3.1") are not checked; only the rewritten
 * headings and paragraphs are.
 */
const stripCommas = (text: string) => text.replace(/(\d),(?=\d{3}\b)/g, '$1');

export function numbersIn(text: string) {
  return [...stripCommas(text).matchAll(/(?<![\w.])\d+(?:\.\d+)?/g)].map(match => match[0]);
}

const escapeDot = (number: string) => number.replace('.', '\\.');

function spacedPattern(number: string) {
  const [whole, fraction] = number.split('.');
  if (whole.length < 4) return null;
  const groups = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '[\\s\\u00a0\\u2009\\u202f]');
  return `${groups}${fraction ? `\\.${fraction}` : ''}`;
}

export function unsupportedNumbers(sections: Pick<RewriteSection, 'heading' | 'paragraphs'>[], sourceText: string) {
  const source = stripCommas(sourceText);
  const present = (pattern: string) => new RegExp(`(?<!\\d)${pattern}(?!\\d)`).test(source);
  const output = sections.map(section => [section.heading, ...section.paragraphs].join('\n')).join('\n');
  return [...new Set(numbersIn(output))].filter(number => {
    if (present(escapeDot(number))) return false;
    const spaced = spacedPattern(number);
    return !(spaced && present(spaced));
  });
}
