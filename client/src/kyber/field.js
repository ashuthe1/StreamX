// Arithmetic modulo q. Montgomery form uses R = 2^16, so every product of two
// reduced values fits in a signed 32-bit integer and nothing needs division.
export const N = 256;
export const Q = 3329;

const Q_INV = -3327; // q^-1 mod 2^16, as a signed 16-bit value
const BARRETT = 20159; // round(2^26 / q)

// Returns a * R^-1 mod q in (-q, q) for |a| < q * 2^15.
export function montgomeryReduce(a) {
  const t = (Math.imul(a, Q_INV) << 16) >> 16;
  return (a - Math.imul(t, Q)) >> 16;
}

export const montgomeryMultiply = (a, b) => montgomeryReduce(Math.imul(a, b));

// Returns a mod q in [-q/2, q/2] for any 16-bit a.
export function barrettReduce(a) {
  return a - Math.imul((Math.imul(BARRETT, a) + (1 << 25)) >> 26, Q);
}

// Maps (-q, q) to [0, q) without branching.
export const toPositive = a => a + ((a >> 31) & Q);
