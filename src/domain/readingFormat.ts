// Reading format: Android Float32 display and Kotlin decimal input rules (W-4).
import { trimKotlin } from './normalize.ts';
export function lineSpacing(multiplier: number): string {
  const scaled = Math.fround(Math.fround(multiplier) * 10);
  if (Number.isNaN(scaled)) throw new RangeError('Cannot round NaN');
  const tenths = Math.max(-2147483648, Math.min(2147483647, Math.round(scaled)));
  return `${Math.trunc(tenths / 10)}.${tenths % 10}`;
}
export const acceptsTextSizeInput = (input: string): boolean => input.length <= 2 && input.split('').every((ch) => ch >= '0' && ch <= '9');
function decimalDigit(char: string): number | null {
  if (!/^\p{Nd}$/u.test(char)) return null;
  const point = char.charCodeAt(0); let first = point;
  while (first > 0 && /^\p{Nd}$/u.test(String.fromCharCode(first - 1))) first--;
  return (point - first) % 10;
}
export function parseTextSize(input: string, low: number, high: number): number | null {
  const value = trimKotlin(input);
  let i = 0, sign = 1n, total = 0n;
  if (value[0] === '-' || value[0] === '+') { sign = value[0] === '-' ? -1n : 1n; i++; }
  if (i === value.length) return null;
  for (; i < value.length; i++) {
    const digit = decimalDigit(value[i]);
    if (digit === null) return null;
    total = total * 10n + BigInt(digit);
    if (total > 2147483648n) return null;
  }
  const result = sign * total;
  if (result < -2147483648n || result > 2147483647n) return null;
  const number = Number(result);
  return number >= low && number <= high ? number : null;
}
