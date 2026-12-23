import { N, Q, barrettReduce, montgomeryMultiply, montgomeryReduce } from './field.js';

const ROOT = 17; // a primitive 256th root of unity mod q
const R = 65536 % Q;
const TO_MONTGOMERY = (R * R) % Q;
const INVERSE_SCALE = 1441; // R^2 / 128 mod q

function reverse7Bits(i) {
  let out = 0;
  for (let bit = 0; bit < 7; bit += 1) out |= ((i >> bit) & 1) << (6 - bit);
  return out;
}

// ROOT^bitreverse(i) in Montgomery form, centred around zero.
export const ZETAS = Int16Array.from({ length: 128 }, (_, i) => {
  let zeta = R;
  for (let n = reverse7Bits(i); n > 0; n -= 1) zeta = (zeta * ROOT) % Q;
  return zeta > Q / 2 ? zeta - Q : zeta;
});

// q has no 512th root of unity, so the transform stops after 7 layers and
// leaves 128 degree-one polynomials. Values grow by at most q per layer, which
// fits in 16 bits, so one reduction at the end is enough.
export function ntt(poly) {
  let k = 1;
  for (let length = 128; length >= 2; length >>= 1) {
    for (let start = 0; start < N; start += 2 * length) {
      const zeta = ZETAS[k];
      k += 1;
      for (let j = start; j < start + length; j += 1) {
        const t = montgomeryMultiply(zeta, poly[j + length]);
        poly[j + length] = poly[j] - t;
        poly[j] += t;
      }
    }
  }
  for (let i = 0; i < N; i += 1) poly[i] = barrettReduce(poly[i]);
  return poly;
}

// The result is multiplied by R, cancelling the R^-1 left by multiplyVectors.
export function inverseNtt(poly) {
  let k = 127;
  for (let length = 2; length <= 128; length <<= 1) {
    // Sums double per layer. Reducing every third layer keeps them below 8q.
    const reduce = length === 8 || length === 64;
    for (let start = 0; start < N; start += 2 * length) {
      const zeta = ZETAS[k];
      k -= 1;
      for (let j = start; j < start + length; j += 1) {
        const low = poly[j];
        const high = poly[j + length];
        poly[j] = reduce ? barrettReduce(low + high) : low + high;
        poly[j + length] = montgomeryMultiply(zeta, high - low);
      }
    }
  }
  for (let i = 0; i < N; i += 1) poly[i] = montgomeryMultiply(poly[i], INVERSE_SCALE);
  return poly;
}

// Inner product of two vectors in the NTT domain, times R^-1. Products are
// summed before reducing: with at most 4 terms they stay inside 32 bits.
export function multiplyVectors(a, b) {
  const out = new Int16Array(N);
  const terms = a.length;
  for (let i = 0; i < N; i += 2) {
    let even = 0;
    let odd = 0;
    let cross = 0;
    for (let t = 0; t < terms; t += 1) {
      const a0 = a[t][i];
      const a1 = a[t][i + 1];
      const b0 = b[t][i];
      const b1 = b[t][i + 1];
      even += Math.imul(a0, b0);
      odd += Math.imul(a1, b1);
      cross += Math.imul(a0, b1) + Math.imul(a1, b0);
    }
    const zeta = i & 2 ? -ZETAS[64 + (i >> 2)] : ZETAS[64 + (i >> 2)];
    out[i] = montgomeryReduce(even + Math.imul(montgomeryReduce(odd), zeta));
    out[i + 1] = montgomeryReduce(cross);
  }
  return out;
}

export function toMontgomery(poly) {
  for (let i = 0; i < N; i += 1) poly[i] = montgomeryMultiply(poly[i], TO_MONTGOMERY);
  return poly;
}
