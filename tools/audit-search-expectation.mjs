// Keep the fixture's exact top results first, followed by distinct compact-line matches.
export function expectedSearchTopThree(exact, compact) {
  const result = [];
  const seen = new Set();
  for (const key of [...exact, ...compact]) {
    if (!seen.has(key)) { result.push(key); seen.add(key); }
    if (result.length === 3) break;
  }
  return result;
}
