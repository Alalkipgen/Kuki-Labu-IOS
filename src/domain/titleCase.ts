// Title case: preserve Android's casing, hyphen and whitespace rules (W-4).
import { trimKotlin } from './normalize.ts';
const letter = (ch: string): boolean => /^\p{L}$/u.test(ch);
const lower = (ch: string): boolean => /^\p{Lowercase}$/u.test(ch);
function uppercaseChar(ch: string): string {
  const upper = ch.toUpperCase();
  return upper.length === 1 ? upper : ch;
}
export function of(raw: string): string {
  return trimKotlin(raw).split(/[\t\n\v\f\r ]+/).map((word) => word.split('-').map((part) => {
    const value = part.toLowerCase();
    for (let i = 0; i < value.length; i++) if (letter(value[i])) return value.slice(0, i) + uppercaseChar(value[i]) + value.slice(i + 1);
    return value;
  }).join('-')).join(' ');
}
export function display(raw: string): string {
  return raw.split('').some(lower) ? trimKotlin(raw) : of(raw);
}
