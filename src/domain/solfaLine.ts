// Solfa line: parse Android key notation and start text (W-4).
import { trimKotlin } from './normalize.ts';
export interface Key { key: string; start: string | null }
export function parse(raw: string): Key | null {
  const match = /Doh[ \t\n\v\f\r]+is[ \t\n\v\f\r]+([A-Ga-g])(♭|♯|#|b(?![A-Za-z]))?[ \t\n\v\f\r.,:;]*(.*)$/.exec(raw);
  if (!match) return null;
  const accidental = match[2] === 'b' || match[2] === '♭' ? '♭' : match[2] === '#' || match[2] === '♯' ? '♯' : '';
  const start = trimKotlin(trimKotlin(match[3]).replace(/[.,;: ]+$/, ''));
  return { key: match[1].toUpperCase() + accidental, start: start || null };
}
export function display(raw: string): string {
  const parsed = parse(raw);
  return parsed ? `Doh is ${parsed.key}${parsed.start === null ? '' : ` · ${parsed.start}`}` : trimKotlin(raw);
}
