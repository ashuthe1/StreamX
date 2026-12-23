import { N, Q, barrettReduce, toPositive } from './field.js';

export function add(target, ...others) {
  for (let i = 0; i < N; i += 1) {
    let sum = target[i];
    for (let t = 0; t < others.length; t += 1) sum += others[t][i];
    target[i] = barrettReduce(sum);
  }
  return target;
}

export function subtract(a, b) {
  const out = new Int16Array(N);
  for (let i = 0; i < N; i += 1) out[i] = barrettReduce(a[i] - b[i]);
  return out;
}

// Packs d bits per coefficient, least significant bit first.
export function encode(poly, d, out, offset) {
  let buffer = 0;
  let bits = 0;
  let position = offset;
  for (let i = 0; i < N; i += 1) {
    buffer |= poly[i] << bits;
    bits += d;
    while (bits >= 8) {
      out[position] = buffer;
      position += 1;
      buffer >>>= 8;
      bits -= 8;
    }
  }
}

export function decode(bytes, d, offset) {
  const out = new Int16Array(N);
  const mask = (1 << d) - 1;
  let buffer = 0;
  let bits = 0;
  let position = offset;
  for (let i = 0; i < N; i += 1) {
    while (bits < d) {
      buffer |= bytes[position] << bits;
      position += 1;
      bits += 8;
    }
    out[i] = buffer & mask;
    buffer >>>= d;
    bits -= d;
  }
  return out;
}

export function encodeFull(poly, out, offset) {
  const reduced = new Int16Array(N);
  for (let i = 0; i < N; i += 1) reduced[i] = toPositive(barrettReduce(poly[i]));
  encode(reduced, 12, out, offset);
}

// round(2^d / q * x) mod 2^d. Multiplying by a scaled 1/q avoids a division
// whose timing could depend on the secret (the KyberSlash attack).
const SHIFT = 2 ** 36;
const INVERSE = Math.ceil(SHIFT / Q) / SHIFT;

export function compress(poly, d) {
  const out = new Int16Array(N);
  const mask = (1 << d) - 1;
  for (let i = 0; i < N; i += 1) {
    const x = toPositive(barrettReduce(poly[i]));
    out[i] = Math.floor(((x << d) + (Q >> 1)) * INVERSE) & mask;
  }
  return out;
}

export function decompress(poly, d) {
  const out = new Int16Array(N);
  for (let i = 0; i < N; i += 1) out[i] = (Math.imul(poly[i], Q) + (1 << (d - 1))) >> d;
  return out;
}
