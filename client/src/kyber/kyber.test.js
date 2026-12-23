/** @jest-environment node */
import { createHash } from 'crypto';
import { MlKem1024, MlKem512, MlKem768 } from 'mlkem';
import { schoolbookMultiply } from './baselines';
import { N, Q, barrettReduce, montgomeryReduce, toPositive } from './field';
import { mlKem1024, mlKem512, mlKem768 } from './index';
import vectors from './nist-vectors.json';
import { inverseNtt, multiplyVectors, ntt } from './ntt';
import { compress, decode, decompress, encode } from './poly';
import { sha3x256, sha3x512, shake128Blocks, shake256 } from './sha3';

const kems = { 'ML-KEM-512': mlKem512, 'ML-KEM-768': mlKem768, 'ML-KEM-1024': mlKem1024 };
const libraries = { 'ML-KEM-512': new MlKem512(), 'ML-KEM-768': new MlKem768(), 'ML-KEM-1024': new MlKem1024() };
const bytes = text => new Uint8Array(Buffer.from(text, 'base64'));
const base64 = value => Buffer.from(value).toString('base64');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const mod = x => ((x % Q) + Q) % Q;
const randomPoly = () => Int16Array.from({ length: N }, () => Math.floor(Math.random() * Q));

describe('NIST vectors', () => {
  test('key generation', () => {
    for (const { set, seed, ek, dk } of vectors.keyGen) {
      const { publicKey, privateKey } = kems[set].generateKeyPair(bytes(seed));
      expect([sha256(publicKey), sha256(privateKey)]).toEqual([ek, dk]);
    }
  });

  test('encapsulation', () => {
    for (const { set, ek, m, c, k } of vectors.encapsulation) {
      const { ciphertext, sharedSecret } = kems[set].encapsulate(bytes(ek), bytes(m));
      expect([sha256(ciphertext), base64(sharedSecret)]).toEqual([c, k]);
    }
  });

  test('decapsulation, including forged ciphertexts', () => {
    for (const { set, c, dk, k } of vectors.decapsulation) {
      expect(base64(kems[set].decapsulate(bytes(c), bytes(dk)))).toBe(k);
    }
  });

  test('key checks', () => {
    for (const { set, kind, key, valid } of vectors.keyCheck) {
      const kem = kems[set];
      const use = () =>
        kind === 'public' ? kem.encapsulate(bytes(key)) : kem.decapsulate(new Uint8Array(kem.ciphertextSize), bytes(key));
      if (valid) expect(use).not.toThrow();
      else expect(use).toThrow(RangeError);
    }
  });
});

test.each(Object.keys(kems))('%s is interchangeable with the mlkem library', async set => {
  const [ours, library] = [kems[set], libraries[set]];
  for (let i = 0; i < 25; i += 1) {
    const mine = ours.generateKeyPair();
    const [ciphertext, secret] = await library.encap(mine.publicKey);
    expect(ours.decapsulate(ciphertext, mine.privateKey)).toEqual(secret);

    const [publicKey, privateKey] = await library.generateKeyPair();
    const sent = ours.encapsulate(publicKey);
    expect(await library.decap(sent.ciphertext, privateKey)).toEqual(sent.sharedSecret);

    sent.ciphertext[i] ^= 1;
    expect(ours.decapsulate(sent.ciphertext, privateKey)).toEqual(await library.decap(sent.ciphertext, privateKey));
  }
});

describe('SHA-3', () => {
  const hex = value => Buffer.from(value).toString('hex');
  const openssl = (name, message, outputLength) => createHash(name, { outputLength }).update(message).digest('hex');

  test('published digests of the empty message', () => {
    expect(hex(sha3x256())).toBe('a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a');
    expect(hex(shake256(32))).toBe('46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f');
  });

  test('matches OpenSSL for every length around the block sizes', () => {
    for (let length = 0; length <= 400; length += 1) {
      const message = Uint8Array.from({ length }, (_, i) => (i * 31 + length) & 255);
      const parts = [message.subarray(0, length >> 1), message.subarray(length >> 1)];
      expect(hex(sha3x256(...parts))).toBe(openssl('sha3-256', message));
      expect(hex(sha3x512(...parts))).toBe(openssl('sha3-512', message));
      expect(hex(shake256(length + 1, ...parts))).toBe(openssl('shake256', message, length + 1));
      const nextBlock = shake128Blocks(...parts);
      expect(hex(nextBlock()) + hex(nextBlock())).toBe(openssl('shake128', message, 336));
    }
  });

  test('streams do not disturb each other', () => {
    const [a, b] = [shake128Blocks([1]), shake128Blocks([2])];
    const mixed = [hex(a()), hex(b()), hex(a()), hex(b())];
    sha3x256([3]);
    expect(mixed[0] + mixed[2]).toBe(openssl('shake128', Uint8Array.of(1), 336));
    expect(mixed[1] + mixed[3]).toBe(openssl('shake128', Uint8Array.of(2), 336));
  });
});

test('wrong sizes are rejected', () => {
  const { publicKey, privateKey } = mlKem768.generateKeyPair();
  expect(() => mlKem768.encapsulate(publicKey.slice(1))).toThrow(TypeError);
  expect(() => mlKem768.decapsulate(new Uint8Array(5), privateKey)).toThrow(TypeError);
  expect(() => mlKem768.decapsulate(new Uint8Array(1088), privateKey.slice(1))).toThrow(TypeError);
});

test('Barrett reduction is right for every 16-bit value', () => {
  let wrong = 0;
  for (let a = -32768; a < 32768; a += 1) {
    const reduced = barrettReduce(a);
    if (mod(reduced) !== mod(a) || Math.abs(reduced) > (Q + 1) / 2 || toPositive(reduced) !== mod(a)) wrong += 1;
  }
  expect(wrong).toBe(0);
});

test('Montgomery reduction is right across its input range', () => {
  const limit = Q * 32768;
  let wrong = 0;
  for (let a = -limit + 1; a < limit; a += 997) {
    const reduced = montgomeryReduce(a);
    if (mod(reduced * 65536) !== mod(a) || Math.abs(reduced) >= Q) wrong += 1;
  }
  expect(wrong).toBe(0);
});

test('compression rounds exactly like the standard for every coefficient', () => {
  let wrong = 0;
  for (const d of [1, 4, 5, 10, 11]) {
    for (let x = 0; x < Q; x += 1) {
      const exact = Number(((BigInt(x) << BigInt(d + 1)) + BigInt(Q)) / BigInt(2 * Q)) % 2 ** d;
      if (compress(new Int16Array(N).fill(x), d)[0] !== exact) wrong += 1;
    }
    for (let y = 0; y < 2 ** d; y += 1) {
      if (decompress(new Int16Array(N).fill(y), d)[0] !== Math.floor((y * Q) / 2 ** d + 0.5)) wrong += 1;
    }
  }
  expect(wrong).toBe(0);
});

test('packing round-trips', () => {
  for (const d of [1, 4, 5, 10, 11, 12]) {
    const poly = randomPoly().map(x => x & ((1 << d) - 1));
    const packed = new Uint8Array(32 * d);
    encode(poly, d, packed, 0);
    expect(decode(packed, d, 0)).toEqual(poly);
  }
});

test('NTT multiplication matches schoolbook multiplication', () => {
  const extremes = [new Int16Array(N).fill(Q - 1), new Int16Array(N).fill(1), new Int16Array(N)];
  const pairs = [...extremes.map(a => [a, extremes[0]]), ...Array.from({ length: 20 }, () => [randomPoly(), randomPoly()])];
  for (const [a, b] of pairs) {
    const product = inverseNtt(multiplyVectors([ntt(a.slice())], [ntt(b.slice())]));
    expect(product.map(mod)).toEqual(schoolbookMultiply(a, b));
  }
});
