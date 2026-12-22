// Backup settings: exact hexadecimal floating-point conversion, round-to-nearest-even.
// Retain 160 significant bits plus a sticky bit; binary64 needs only 53 plus guard bits.
const bytes = new DataView(new ArrayBuffer(8));
const roundedShift = (n: bigint, shift: number): bigint => {
  if (shift <= 0) return n << BigInt(-shift);
  const k = BigInt(shift), q = n >> k, remainder = n - (q << k), halfway = 1n << (k - 1n);
  return q + (remainder > halfway || (remainder === halfway && (q & 1n) !== 0n) ? 1n : 0n);
};
export function javaHexFloat(text: string): number | null {
  const match = /^([+-]?)0[xX](?:([\da-fA-F]+)(?:\.([\da-fA-F]*))?|\.([\da-fA-F]+))[pP]([+-]?\d+)[fFdD]?$/.exec(text);
  if (!match) return null;
  const negative = match[1] === '-', fraction = match[3] ?? match[4] ?? '';
  const digits = ((match[2] ?? '') + fraction).replace(/^0+/, '');
  if (!digits) return negative ? -0 : 0;
  const take = digits.slice(0, 40), rest = digits.slice(40);
  let significand = BigInt(`0x${take}`);
  let exponent = Number(match[5]) - 4 * fraction.length + 4 * rest.length;
  if (/[1-9a-fA-F]/.test(rest)) { significand = (significand << 1n) | 1n; exponent--; }
  let highest = significand.toString(2).length - 1 + exponent;
  let magnitude: bigint;
  if (highest > 1023) magnitude = 0x7ff0000000000000n;
  else if (highest < -1075) magnitude = 0n;
  else if (highest < -1022) magnitude = roundedShift(significand, -(exponent + 1074));
  else {
    let mantissa = roundedShift(significand, significand.toString(2).length - 53);
    if (mantissa === (1n << 53n)) { mantissa >>= 1n; highest++; }
    magnitude = highest > 1023 ? 0x7ff0000000000000n
      : (BigInt(highest + 1023) << 52n) | (mantissa - (1n << 52n));
  }
  bytes.setBigUint64(0, magnitude | (negative ? 1n << 63n : 0n));
  return bytes.getFloat64(0);
}
