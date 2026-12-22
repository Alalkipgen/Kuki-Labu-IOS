// Backup integer validation: Android Long semantics with strict exponent syntax (W-24).
const MIN_LONG = -(1n << 63n);
const MAX_LONG = (1n << 63n) - 1n;

/** Decode a raw token using Android Long arithmetic after validating exponent grammar. */
export function parseKotlinLong(token: string): bigint | null {
  if (!token) return null;
  // Backup exponent grammar: Android-generated numbers never contain malformed exponents.
  if (/[eE]/.test(token) && !/^-?[0-9]+[eE][+-]?[0-9]+$/.test(token)) return null;
  let value = 0n, exponent = 0n;
  let negative = false, exponentPositive = false, hasExponent = false;
  let index = 0;
  while (index < token.length) {
    const char = token[index];
    if ((char === 'e' || char === 'E') && !hasExponent) {
      if (index === 0) return null;
      hasExponent = true; exponentPositive = true; index++; continue;
    }
    if ((char === '-' || char === '+') && hasExponent) {
      exponentPositive = char === '+'; index++; continue;
    }
    if (char === '-') {
      if (index !== 0) return null;
      negative = true; index++; continue;
    }
    if (char < '0' || char > '9') return null;
    const digit = BigInt(char.charCodeAt(0) - 48);
    if (hasExponent) exponent = BigInt.asIntN(64, exponent * 10n + digit);
    else {
      value = BigInt.asIntN(64, value * 10n - digit);
      if (value > 0n) return null;
    }
    index++;
  }
  if (!index || (negative && index === 1)) return null;
  if (hasExponent) {
    const power = exponentPositive ? Number(exponent) : -Number(exponent);
    const result = Number(value) * (10 ** power);
    if (result > Number(MAX_LONG) || result < Number(MIN_LONG) || Math.floor(result) !== result) return null;
    // Kotlin Double.toLong saturates at the bounds after its floating-point conversion.
    value = result >= Number(MAX_LONG) ? MAX_LONG : result <= Number(MIN_LONG) ? MIN_LONG : BigInt(result);
  }
  if (negative) return value;
  return value === MIN_LONG ? null : -value;
}
