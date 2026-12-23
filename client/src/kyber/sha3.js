import { keccakF } from './keccak.js';

const SHA3 = 0x06;
const SHAKE = 0x1f;
const WORDS = 50;

// Hashing is synchronous, so one-shot calls can share a state. It is wiped
// after each use because Kyber feeds it secrets.
const sharedState = new Int32Array(WORDS);
const scratch = new Int32Array(WORDS);

const xorByte = (state, position, byte) => {
  state[position >> 2] ^= byte << (8 * (position & 3));
};

function absorb(state, rate, suffix, parts) {
  let position = 0;
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) {
      xorByte(state, position, part[i]);
      position += 1;
      if (position === rate) {
        keccakF(state, scratch);
        position = 0;
      }
    }
  }
  xorByte(state, position, suffix);
  xorByte(state, rate - 1, 0x80);
  keccakF(state, scratch);
}

function squeeze(state, out, start, length) {
  for (let i = 0; i < length; i += 1) out[start + i] = state[i >> 2] >>> (8 * (i & 3));
}

function hash(rate, suffix, length, parts) {
  const out = new Uint8Array(length);
  absorb(sharedState, rate, suffix, parts);
  for (let done = 0; done < length; done += rate) {
    if (done > 0) keccakF(sharedState, scratch);
    squeeze(sharedState, out, done, Math.min(rate, length - done));
  }
  sharedState.fill(0);
  scratch.fill(0);
  return out;
}

// Each takes any number of byte arrays and hashes them as if concatenated.
export const sha3x256 = (...parts) => hash(136, SHA3, 32, parts);
export const sha3x512 = (...parts) => hash(72, SHA3, 64, parts);
export const shake256 = (length, ...parts) => hash(136, SHAKE, length, parts);

export const SHAKE128_BLOCK = 168;

// Returns a function that yields the next block of SHAKE128 output. It reuses
// one buffer, so read a block before asking for the next.
export function shake128Blocks(...parts) {
  const state = new Int32Array(WORDS);
  const block = new Uint8Array(SHAKE128_BLOCK);
  let started = false;
  return () => {
    if (started) keccakF(state, scratch);
    else absorb(state, SHAKE128_BLOCK, SHAKE, parts);
    started = true;
    squeeze(state, block, 0, SHAKE128_BLOCK);
    return block;
  };
}
