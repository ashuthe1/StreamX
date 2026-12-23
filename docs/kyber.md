# Our Kyber implementation

StreamX encrypts with its own JavaScript implementation of ML-KEM, the NIST standard (FIPS 203) that
CRYSTALS-Kyber became. It follows the design in our paper, *Optimized Software-Only Implementation of
CRYSTALS-Kyber for Post-Quantum Cryptography* ([10.5281/zenodo.15504846](https://doi.org/10.5281/Zenodo.15504846)),
and adds the improvements below. The code is in [`client/src/kyber`](../client/src/kyber).

It has not been independently audited. Treat it as research code.

## How the chat uses it

1. Each browser generates an ML-KEM-768 key pair. The private key stays there.
2. For every message the sender encapsulates a fresh 32-byte secret to the recipient's public key.
3. That secret is the AES-256-GCM key for the message. AES comes from the browser's Web Crypto API.

The server hands out public keys, so users have to trust it not to swap them. A key also has no forward
secrecy: whoever steals a private key can read everything that was encrypted to it.

## From the paper

| Paper | Code |
| --- | --- |
| NTT and inverse NTT with precomputed twiddle factors | `ntt.js` |
| Montgomery reduction | `field.js` |
| Constant-time comparison, no branches on secrets | `kem.js`, `poly.js`, `sampling.js` |
| Schoolbook and NTT + Montgomery variants for comparison | `baselines.js` |

## Improvements

- **Final standard.** FIPS 203 changed how Kyber derives secrets. Following it makes the code
  interoperable with other ML-KEM implementations and testable against NIST's vectors.
- **Every security level.** ML-KEM-512, 768 and 1024 share one implementation. The chat uses 768.
- **Lazy reduction.** The NTT reduces once at the end instead of after each butterfly, the inverse every
  third layer, and matrix products are summed in 32 bits before a single Montgomery reduction. Comments in
  the code give the bounds that make this safe.
- **Expanded keys are reused.** Expanding the matrix from its seed dominates encapsulation, so it is done
  once per key.
- **No secret-dependent division.** Compression multiplies by a scaled inverse of q, which avoids the
  KyberSlash timing leak.

- **Our own SHA-3 and SHAKE.** With fast arithmetic, hashing became the bottleneck. `keccak.js` unrolls the
  Keccak round and writes it one row at a time into a second array. That was 5.6 times faster than the
  permutation in `@noble/hashes`, and faster than the more obvious layout with all 25 lanes in local
  variables. The state is wiped after every hash.

Nothing in this directory depends on another package. `mlkem` and `@noble/hashes` are installed only for
tests and benchmarks.

## Evidence that it is correct

- All 240 cases in NIST's ACVP files pass: 75 key generation, 75 encapsulation, 30 decapsulation and 60 key
  checks. `npm test` runs a 102-case subset kept in the repository.
- 9,000 exchanges with the `mlkem` library, a third of them with forged ciphertexts, and 1,000 with Go's
  `crypto/mlkem` gave identical results. `npm test` repeats a smaller run against `mlkem`.
- SHA-3 and SHAKE match OpenSSL for every message length from 0 to 1,400 bytes. `npm test` covers 0 to 400.
- Barrett reduction is checked for every 16-bit input, compression for every coefficient, and NTT products
  against schoolbook multiplication.

## Benchmarks

Node 24 on Apple silicon, median times in milliseconds from `npm run bench:kyber`. Times vary between runs
and machines, so rerun it before quoting a number.

Polynomial arithmetic of key generation:

| | Schoolbook | NTT + Montgomery | Ours | vs schoolbook | vs NTT + Montgomery |
| --- | --- | --- | --- | --- | --- |
| ML-KEM-512 | 2.070 | 0.0135 | 0.0109 | 189x | 1.2x |
| ML-KEM-768 | 6.244 | 0.0223 | 0.0169 | 369x | 1.3x |
| ML-KEM-1024 | 11.330 | 0.0328 | 0.0233 | 486x | 1.4x |

Hashing, against `@noble/hashes`:

| | Ours | noble | |
| --- | --- | --- | --- |
| Matrix entry (SHAKE128, 504 bytes) | 0.0028 | 0.0092 | 3.4x |
| Noise (SHAKE256, 128 bytes) | 0.0009 | 0.0032 | 3.5x |
| Public key (SHA3-256, 1,184 bytes) | 0.0082 | 0.0279 | 3.4x |

Full operations, with the speedup over `mlkem` 2.3.1 in brackets:

| | Generate | Encapsulate | known key | Decapsulate | known key |
| --- | --- | --- | --- | --- | --- |
| ML-KEM-512 | 0.050 (7.0x) | 0.050 (8.8x) | 0.027 | 0.071 (6.2x) | 0.045 |
| ML-KEM-768 | 0.080 (7.6x) | 0.079 (9.1x) | 0.034 | 0.104 (7.8x) | 0.056 |
| ML-KEM-1024 | 0.118 (7.7x) | 0.115 (9.2x) | 0.043 | 0.149 (7.8x) | 0.073 |

What each step contributed to ML-KEM-768, as the speedup over `mlkem`:

| | Generate | Encapsulate | Decapsulate |
| --- | --- | --- | --- |
| Our arithmetic with `@noble/hashes` | 3.5x | 3.9x | 3.2x |
| Our arithmetic with our SHA-3 | 7.6x | 9.1x | 7.8x |

How to read these:

- The first two columns of the first table are rebuilt from the paper's description, because its original
  code isn't in this repository. The paper reports 125 ms and 72 ms for Kyber512 on unstated hardware, so
  the absolute numbers can't be compared.
- Hashing is still around 70% of key generation, down from around 85%.
- Browsers differ from Node. In a Chromium-based one, lazy reduction roughly doubled the speed of the
  arithmetic, while our SHA-3 made full ML-KEM-768 operations about 1.4 times faster, less than in Node. The
  console's Kyber tab measures the browser you are using.

## Timing leaks

`npm run bench:kyber` also compares decapsulation of a valid ciphertext with forged ones, 20,000 of each, in
the style of dudect. |t| was at most 1.8 across the runs above, where 4.5 would suggest a leak. That is
evidence, not proof: JavaScript engines give no constant-time guarantee, and this checks one kind of leak.
