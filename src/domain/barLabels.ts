// Book bar: measure full, mixed, then short names without changing their order.
export function choose(
  full: readonly string[], short: readonly string[], selectedIndex: number,
  fits: (names: readonly string[]) => boolean,
): readonly string[] {
  if (full.length !== short.length) throw new Error('full and short names differ in count');
  if (fits(full)) return full;
  const mixed = full.map((name, index) => index === selectedIndex ? name : short[index]);
  return fits(mixed) ? mixed : short;
}
