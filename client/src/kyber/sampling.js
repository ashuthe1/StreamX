import { N, Q } from './field.js';
import { shake128Blocks, shake256 } from './sha3.js';

// Uniform polynomial from a public seed, by rejecting values >= q. The timing
// varies, but only with public data.
export function sampleUniform(seed, x, y) {
  const nextBlock = shake128Blocks(seed, [x, y]);
  const out = new Int16Array(N);
  let count = 0;
  while (count < N) {
    const block = nextBlock();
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
  }
  return out;
}

// Small noise polynomial: each coefficient is the difference between two sums
// of eta random bits, counted without branching on them.
export function sampleNoise(seed, nonce, eta) {
  const bytes = shake256(64 * eta, seed, [nonce]);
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
