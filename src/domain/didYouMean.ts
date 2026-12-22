// Search suggestions: Android UTF-16 edit distance and vocabulary order (W-4).
import { text as normalize } from './normalize.ts';
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i), current = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    [previous, current] = [current, previous];
  }
  return previous[b.length];
}
export function suggest(rawQuery: string, vocabulary: ReadonlySet<string>, variants: Record<string, string>): string | null {
  if (!vocabulary.size) return null;
  const tokens = normalize(rawQuery, variants).split(' ').filter(Boolean);
  if (!tokens.length) return null;
  let changed = false;
  const corrected = tokens.map((token) => {
    if (vocabulary.has(token) || token.length < 4) return token;
    let best: string | null = null, distance = 3;
    for (const candidate of vocabulary) {
      if (Math.abs(candidate.length - token.length) > 2) continue;
      const next = editDistance(token, candidate);
      if (next >= 1 && next < distance) { best = candidate; distance = next; }
    }
    if (best !== null) { changed = true; return best; }
    return token;
  });
  return changed ? corrected.join(' ') : null;
}
