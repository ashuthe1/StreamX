// The two variants compared in the paper, rebuilt from its description. They
// exist for benchmarks and tests only and never handle real keys.
import { sha3_512 } from '@noble/hashes/sha3.js';
import { N, Q, barrettReduce, montgomeryMultiply } from './field.js';
import { ZETAS, multiplyVectors, ntt, toMontgomery } from './ntt.js';
import { add } from './poly.js';
import { sampleNoise, sampleUniform } from './sampling.js';

const range = (length, make) => Array.from({ length }, (_, i) => make(i));

export function schoolbookMultiply(a, b) {
  const out = new Int16Array(N);
  for (let i = 0; i < N; i += 1) {
    for (let j = 0; j < N; j += 1) {
      const product = (a[i] * b[j]) % Q;
      const at = (i + j) % N;
      out[at] = (out[at] + (i + j < N ? product : Q - product)) % Q;
    }
  }
  return out;
}

function eagerNtt(poly) {
  let k = 1;
  for (let length = 128; length >= 2; length >>= 1) {
    for (let start = 0; start < N; start += 2 * length) {
      const zeta = ZETAS[k];
      k += 1;
      for (let j = start; j < start + length; j += 1) {
        const t = montgomeryMultiply(zeta, poly[j + length]);
        poly[j + length] = barrettReduce(poly[j] - t);
        poly[j] = barrettReduce(poly[j] + t);
      }
    }
  }
  return poly;
}

function eagerMultiply(a, b) {
  const out = new Int16Array(N);
  for (let i = 0; i < N; i += 2) {
    const zeta = i & 2 ? -ZETAS[64 + (i >> 2)] : ZETAS[64 + (i >> 2)];
    out[i] = montgomeryMultiply(montgomeryMultiply(a[i + 1], b[i + 1]), zeta) + montgomeryMultiply(a[i], b[i]);
    out[i + 1] = montgomeryMultiply(a[i], b[i + 1]) + montgomeryMultiply(a[i + 1], b[i]);
  }
  return out;
}

const VARIANTS = {
  schoolbook: { transform: poly => poly, row: (a, s) => add(...a.map((poly, j) => schoolbookMultiply(poly, s[j]))) },
  paper: { transform: eagerNtt, row: (a, s) => toMontgomery(add(...a.map((poly, j) => eagerMultiply(poly, s[j])))) },
  ours: { transform: ntt, row: (a, s) => toMontgomery(multiplyVectors(a, s)) },
};

// t = A * s + e, the core of key generation, and everything around it.
export function keyGenerationSteps(variant, k, eta) {
  const { transform, row } = VARIANTS[variant];
  const matrix = range(k, i => range(k, j => sampleUniform(new Uint8Array(32), j, i)));
  const noise = range(2 * k, i => sampleNoise(new Uint8Array(32), i, eta));

  const arithmetic = (rows = matrix, small = noise) => {
    const s = small.slice(0, k).map(poly => transform(poly.slice()));
    return rows.map((a, i) => add(row(a, s), transform(small[k + i].slice())));
  };
  const full = () => {
    const seed = sha3_512(crypto.getRandomValues(new Uint8Array(32)));
    const rho = seed.subarray(0, 32);
    const sigma = seed.subarray(32);
    return arithmetic(
      range(k, i => range(k, j => sampleUniform(rho, j, i))),
      range(2 * k, i => sampleNoise(sigma, i, eta))
    );
  };
  return { arithmetic, full };
}
