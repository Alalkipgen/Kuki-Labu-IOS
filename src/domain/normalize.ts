// Normalize: port Android Normalize.kt using UTF-16 code units, not Unicode decomposition.
const kotlinWhitespace = /^[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]$/u;
const javaLetterOrDigit = /^[\p{L}\p{Nd}]$/u;
export function trimKotlin(value: string): string {
  let first = 0, last = value.length;
  while (first < last && kotlinWhitespace.test(value[first])) first++;
  while (last > first && kotlinWhitespace.test(value[last - 1])) last--;
  return value.slice(first, last);
}
export function text(raw: string, variants: Record<string, string>): string {
  let value = raw.toLowerCase().replace(/[’‘ʼ]/g, "'");
  for (const [from, to] of Object.entries(variants).sort((a, b) => b[0].length - a[0].length)) {
    value = value.replaceAll(from, to);
  }
  let filtered = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    filtered += javaLetterOrDigit.test(ch) || ch === "'" || kotlinWhitespace.test(ch) ? ch : ' ';
  }
  return trimKotlin(filtered.replace(/[ \t\n\v\f\r]+/g, ' '));
}
export function tokens(raw: string, variants: Record<string, string>): string[] {
  return text(raw, variants).split(' ').filter(Boolean);
}
