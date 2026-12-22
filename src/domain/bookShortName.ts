// Book bar: the same known prefixes and UTF-16 three-character fallback as Android.
const known: readonly (readonly [string, string])[] = [
  ['houbung', 'HBL'], ['ladeilhen', 'LDL'], ['lachom', 'LCM'],
];

// Kotlin Char.isWhitespace covers Java whitespace plus Unicode space characters.
const kotlinEdgeWhitespace = /^[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+|[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/g;

export function of(id: string, title: string): string {
  const lowerId = id.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const found = known.find(([prefix]) => lowerId.startsWith(prefix) || lowerTitle.startsWith(prefix));
  if (found) return found[1];
  const short = title.replace(kotlinEdgeWhitespace, '').slice(0, 3).toUpperCase();
  return short || id.slice(0, 3).toUpperCase();
}
