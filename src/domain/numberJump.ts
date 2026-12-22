// Number jump: port Android NumberJump.kt, including Java regex whitespace (W-5).
export interface JumpTarget { bookCode: string | null; number: number }
const pattern = /^[\t\n\x0B\f\r ]*(?:([A-Za-z]{1,12})[\t\n\x0B\f\r ]+)?([0-9]{1,4})[\t\n\x0B\f\r ]*$/;

export function parse(raw: string): JumpTarget | null {
  const match = pattern.exec(raw);
  if (!match || match[0].length !== raw.length) return null;
  const number = Number(match[2]);
  if (number <= 0) return null;
  return { bookCode: match[1] ? match[1].toLowerCase() : null, number };
}
