import { shake128, shake256 } from '@noble/hashes/sha3.js';
import { N, Q } from './field.js';

const BLOCK = 168;

// Uniform polynomial from a public seed, by rejecting values >= q. The timing
// varies, but only with public data.
export function sampleUniform(seed, x, y) {
  const input = new Uint8Array(34);
  input.set(seed);
  input[32] = x;
  input[33] = y;
  const stream = shake128.create({}).update(input);

  const out = new Int16Array(N);
  let count = 0;
  let block = stream.xof(3 * BLOCK);
  while (count < N) {
    for (let i = 0; i < block.length && count < N; i += 3) {
      const first = block[i] | ((block[i + 1] & 15) << 8);
      const second = (block[i + 1] >> 4) | (block[i + 2] << 4);
      if (first < Q) {
        out[count] = first;
        count += 1;
      }
      if (second < Q && count < N) {
        out[count] = second;
        count += 1;
      }
    }
    if (count < N) block = stream.xof(BLOCK);
  }
  return out;
}

// Small noise polynomial: each coefficient is the difference between two sums
// of eta random bits, counted without branching on them.
export function sampleNoise(seed, nonce, eta) {
  const input = new Uint8Array(33);
  input.set(seed);
  input[32] = nonce;
  const bytes = shake256(input, { dkLen: 64 * eta });
  const out = new Int16Array(N);

  if (eta === 2) {
    for (let i = 0; i < N; i += 2) {
      const byte = bytes[i >> 1];
      const pairs = (byte & 0x55) + ((byte >> 1) & 0x55);
      out[i] = (pairs & 3) - ((pairs >> 2) & 3);
      out[i + 1] = ((pairs >> 4) & 3) - ((pairs >> 6) & 3);
    }
    return out;
  }
  for (let i = 0; i < N; i += 4) {
    const at = (i >> 2) * 3;
    const word = bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
    const triples = (word & 0x249249) + ((word >> 1) & 0x249249) + ((word >> 2) & 0x249249);
    for (let j = 0; j < 4; j += 1) {
      out[i + j] = ((triples >> (6 * j)) & 7) - ((triples >> (6 * j + 3)) & 7);
    }
  }
  return out;
}
