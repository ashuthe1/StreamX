import { sha3_256, sha3_512, shake256 } from '@noble/hashes/sha3.js';
import { Q } from './field.js';
import { inverseNtt, multiplyVectors, ntt, toMontgomery } from './ntt.js';
import { add, compress, decode, decompress, encode, encodeFull, subtract } from './poly.js';
import { sampleNoise, sampleUniform } from './sampling.js';

const POLY = 384;
const SEED = 32;

const range = (length, make) => Array.from({ length }, (_, i) => make(i));

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

// Compares every byte whatever the outcome. Returns 0 when equal, 1 otherwise.
function differs(a, b) {
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return (-difference >>> 31) & 1;
}

function expectBytes(value, length, name) {
  if (!(value instanceof Uint8Array) || value.length !== length) {
    throw new TypeError(`${name} must be ${length} bytes`);
  }
}

// ML-KEM as standardised in FIPS 203, for one parameter set.
export function createKem({ name, k, eta1, du, dv }) {
  const publicKeySize = POLY * k + SEED;
  const privateKeySize = 2 * POLY * k + 3 * SEED;
  const ciphertextSize = 32 * (du * k + dv);

  // Expanding a key costs more than using it, so expanded keys are kept for as
  // long as the caller holds on to the key bytes.
  const publicKeys = new WeakMap();
  const privateKeys = new WeakMap();

  const expandMatrix = seed => range(k, i => range(k, j => sampleUniform(seed, j, i)));
  const transpose = matrix => range(k, i => range(k, j => matrix[j][i]));

  function expandPublicKey(publicKey) {
    const cached = publicKeys.get(publicKey);
    if (cached) return cached;
    expectBytes(publicKey, publicKeySize, 'public key');
    const t = range(k, i => decode(publicKey, 12, i * POLY));
    if (t.some(poly => poly.some(coefficient => coefficient >= Q))) throw new RangeError('invalid public key');
    const expanded = {
      t,
      columns: transpose(expandMatrix(publicKey.subarray(POLY * k))),
      hash: sha3_256(publicKey),
    };
    publicKeys.set(publicKey, expanded);
    return expanded;
  }

  function expandPrivateKey(privateKey) {
    const cached = privateKeys.get(privateKey);
    if (cached) return cached;
    expectBytes(privateKey, privateKeySize, 'private key');
    const publicKey = privateKey.slice(POLY * k, POLY * k + publicKeySize);
    const hash = privateKey.slice(-2 * SEED, -SEED);
    const { hash: expected } = expandPublicKey(publicKey);
    if (differs(hash, expected)) throw new RangeError('invalid private key');
    const expanded = {
      s: range(k, i => decode(privateKey, 12, i * POLY)),
      publicKey,
      z: privateKey.slice(-SEED),
    };
    privateKeys.set(privateKey, expanded);
    return expanded;
  }

  function encrypt({ t, columns }, message, coins) {
    const r = range(k, i => ntt(sampleNoise(coins, i, eta1)));
    const out = new Uint8Array(ciphertextSize);
    for (let i = 0; i < k; i += 1) {
      const u = add(inverseNtt(multiplyVectors(columns[i], r)), sampleNoise(coins, k + i, 2));
      encode(compress(u, du), du, out, 32 * du * i);
    }
    const v = add(
      inverseNtt(multiplyVectors(t, r)),
      sampleNoise(coins, 2 * k, 2),
      decompress(decode(message, 1, 0), 1)
    );
    encode(compress(v, dv), dv, out, 32 * du * k);
    return out;
  }

  function decrypt(s, ciphertext) {
    const u = range(k, i => ntt(decompress(decode(ciphertext, du, 32 * du * i), du)));
    const v = decompress(decode(ciphertext, dv, 32 * du * k), dv);
    const message = new Uint8Array(SEED);
    encode(compress(subtract(v, inverseNtt(multiplyVectors(s, u))), 1), 1, message, 0);
    return message;
  }

  // The seeds are parameters only so that test vectors can fix them.
  function generateKeyPair(seed = crypto.getRandomValues(new Uint8Array(2 * SEED))) {
    expectBytes(seed, 2 * SEED, 'seed');
    const expandedSeed = sha3_512(concat(seed.subarray(0, SEED), Uint8Array.of(k)));
    const rho = expandedSeed.subarray(0, SEED);
    const sigma = expandedSeed.subarray(SEED);

    const rows = expandMatrix(rho);
    const s = range(k, i => ntt(sampleNoise(sigma, i, eta1)));
    const t = range(k, i =>
      add(toMontgomery(multiplyVectors(rows[i], s)), ntt(sampleNoise(sigma, k + i, eta1)))
    );

    const publicKey = new Uint8Array(publicKeySize);
    const privateKey = new Uint8Array(privateKeySize);
    for (let i = 0; i < k; i += 1) {
      encodeFull(t[i], publicKey, i * POLY);
      encodeFull(s[i], privateKey, i * POLY);
    }
    publicKey.set(rho, POLY * k);
    privateKey.set(publicKey, POLY * k);
    privateKey.set(sha3_256(publicKey), POLY * k + publicKeySize);
    privateKey.set(seed.subarray(SEED), privateKeySize - SEED);
    return { publicKey, privateKey };
  }

  function encapsulate(publicKey, message = crypto.getRandomValues(new Uint8Array(SEED))) {
    expectBytes(message, SEED, 'message');
    const expanded = expandPublicKey(publicKey);
    const derived = sha3_512(concat(message, expanded.hash));
    return {
      ciphertext: encrypt(expanded, message, derived.subarray(SEED)),
      sharedSecret: derived.slice(0, SEED),
    };
  }

  // A forged ciphertext yields a random-looking secret rather than an error,
  // so an attacker learns nothing from how decapsulation went.
  function decapsulate(ciphertext, privateKey) {
    expectBytes(ciphertext, ciphertextSize, 'ciphertext');
    const { s, publicKey, z } = expandPrivateKey(privateKey);
    const expanded = expandPublicKey(publicKey);
    const message = decrypt(s, ciphertext);
    const derived = sha3_512(concat(message, expanded.hash));
    const rejected = shake256(concat(z, ciphertext), { dkLen: SEED });
    const mask = -differs(ciphertext, encrypt(expanded, message, derived.subarray(SEED)));
    const sharedSecret = new Uint8Array(SEED);
    for (let i = 0; i < SEED; i += 1) sharedSecret[i] = (derived[i] & ~mask) | (rejected[i] & mask);
    return sharedSecret;
  }

  return { name, publicKeySize, privateKeySize, ciphertextSize, generateKeyPair, encapsulate, decapsulate };
}
