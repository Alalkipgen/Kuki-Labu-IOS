// Recent searches: Kotlin-compatible trimming, ordering and case comparisons (W-4).
import { trimKotlin } from './normalize.ts';

const MAX = 10;
function upperChar(ch: string): string {
  const upper = ch.toUpperCase();
  return [...upper].length === 1 ? upper : ch;
}
function lowerChar(ch: string): string {
  const lower = ch.toLowerCase();
  return [...lower].length === 1 ? lower : [...lower][0];
}
export function sameIgnoreCase(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const aPoints = [...a], bPoints = [...b];
  if (aPoints.length !== bPoints.length) return false;
  for (let i = 0; i < aPoints.length; i++) {
    if (aPoints[i] === bPoints[i]) continue;
    const left = upperChar(aPoints[i]), right = upperChar(bPoints[i]);
    if (left !== right && lowerChar(left) !== lowerChar(right)) return false;
  }
  return true;
}
export function record(current: readonly string[], raw: string): string[] {
  const q = trimKotlin(raw).replace(/[ \t\n\v\f\r]+/g, ' ');
  return q ? [q, ...current.filter((item) => !sameIgnoreCase(item, q))].slice(0, MAX) : [...current];
}
export function remove(current: readonly string[], query: string): string[] {
  return current.filter((item) => !sameIgnoreCase(item, query));
}
export function restore(current: readonly string[], previous: readonly string[]): string[] {
  return [...current, ...previous.filter((item) => !current.some((x) => sameIgnoreCase(x, item)))].slice(0, MAX);
}
