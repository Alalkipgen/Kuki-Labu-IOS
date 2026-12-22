// Backup decimal settings: Java 17-compatible binary64 formatting (work in progress).
// Comparisons are exact rational arithmetic; the legacy long-path overflow is reproduced below.
type Fraction = readonly [bigint, bigint];
const buffer = new ArrayBuffer(8);
const data = new DataView(buffer);
const bits = (value: number): bigint => { data.setFloat64(0, value); return data.getBigUint64(0); };
function fraction(encoded: bigint): Fraction {
  const exponent = Number((encoded >> 52n) & 2047n);
  const trailing = encoded & ((1n << 52n) - 1n);
  const significand = exponent === 0 ? trailing : (1n << 52n) | trailing;
  const power = exponent === 0 ? -1074 : exponent - 1075;
  return power >= 0 ? [significand << BigInt(power), 1n] : [significand, 1n << BigInt(-power)];
}
const plus = ([a, b]: Fraction, [c, d]: Fraction): Fraction => [a * d + b * c, b * d];
const minus = ([a, b]: Fraction, [c, d]: Fraction): Fraction => [a * d - b * c, b * d];
const half = ([a, b]: Fraction): Fraction => [a, b * 2n];
const compare = ([a, b]: Fraction, [c, d]: Fraction): bigint => a * d - b * c;
const roundEven = (numerator: bigint, denominator: bigint): bigint => {
  const quotient = numerator / denominator, remainder = numerator % denominator;
  return quotient + (remainder * 2n > denominator || (remainder * 2n === denominator && quotient % 2n === 1n) ? 1n : 0n);
};

export function javaDouble(input: number): string {
  if (Number.isNaN(input)) return 'NaN';
  if (!Number.isFinite(input)) return input < 0 ? '-Infinity' : 'Infinity';
  if (input === 0) return Object.is(input, -0) ? '-0.0' : '0.0';
  const negative = input < 0, value = Math.abs(input), encoded = bits(value), exact = fraction(encoded);
  const lower = half(plus(exact, fraction(encoded - 1n)));
  const upper = encoded === 0x7fefffffffffffffn ||
    ((encoded & ((1n << 52n) - 1n)) === 0n && encoded > 0x0010000000000000n)
    ? plus(exact, half(minus(exact, fraction(encoded - 1n))))
    : half(plus(exact, fraction(encoded + 1n)));
  const binaryExponent = Number((encoded >> 52n) & 2047n) - 1023;
  let digits = '', exponent = 0;
  if (binaryExponent >= 52 && binaryExponent <= 62) {
    const discarded = binaryExponent < 54 ? 0 : (1n << BigInt(binaryExponent - 54)).toString().length - 1;
    const power = 10n ** BigInt(discarded);
    digits = (roundEven(exact[0] / exact[1], power) * power).toString();
    exponent = digits.length - 1;
  } else {
    for (let precision = 2; precision <= 20; precision++) {
      let decimalExponent = Number(value.toExponential(20).split('e')[1]);
      const scale = precision - 1 - decimalExponent;
      const numerator = exact[0] * (scale >= 0 ? 10n ** BigInt(scale) : 1n);
      const denominator = exact[1] * (scale < 0 ? 10n ** BigInt(-scale) : 1n);
      let rounded = roundEven(numerator, denominator);
      // Java 17's signed-long digit path overflows its upper-bound addition at
      // binary exponent 84, after the seventeenth digit. Derive the operands
      // in decimal units rather than applying a rounded decimal cutoff.
      if (binaryExponent === 84 && precision === 17) {
        const remainder = (exact[0] / exact[1]) % 1_000_000_000n;
        const digitsRemainder = remainder * (5n ** 25n) / 100_000_000n;
        const halfUlp = 64n * (10n ** 17n);
        if (digitsRemainder + halfUlp >= (1n << 63n)) rounded = numerator / denominator;
      }
      if (rounded >= 10n ** BigInt(precision)) { rounded /= 10n; decimalExponent++; }
      const decimalPower = decimalExponent - precision + 1;
      const candidate: Fraction = decimalPower >= 0
        ? [rounded * 10n ** BigInt(decimalPower), 1n]
        : [rounded, 10n ** BigInt(-decimalPower)];
      if (compare(candidate, lower) > 0n && compare(candidate, upper) < 0n) {
        digits = rounded.toString().padStart(precision, '0'); exponent = decimalExponent; break;
      }
    }
  }
  if (!digits) throw new RangeError('Unable to format backup number');
  digits = digits.replace(/0+$/, '');
  let output: string;
  if (exponent >= -3 && exponent < 7) {
    const point = exponent + 1;
    output = point <= 0 ? `0.${'0'.repeat(-point)}${digits}`
      : point >= digits.length ? `${digits}${'0'.repeat(point - digits.length)}.0`
      : `${digits.slice(0, point)}.${digits.slice(point)}`;
  } else output = `${digits[0]}.${digits.slice(1) || '0'}E${exponent}`;
  return negative ? `-${output}` : output;
}
