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

SHA-3 and SHAKE come from `@noble/hashes`.

## Evidence that it is correct

- All 240 cases in NIST's ACVP files pass: 75 key generation, 75 encapsulation, 30 decapsulation and 60 key
  checks. `npm test` runs a 102-case subset kept in the repository.
- 9,000 exchanges with the `mlkem` library, a third of them with forged ciphertexts, and 1,000 with Go's
  `crypto/mlkem` gave identical results. `npm test` repeats a smaller run against `mlkem`.
- Barrett reduction is checked for every 16-bit input, compression for every coefficient, and NTT products
  against schoolbook multiplication.

## Benchmarks

Node 24 on Apple silicon, median times in milliseconds from `npm run bench:kyber`. Times vary between runs
and machines, so rerun it before quoting a number.

Polynomial arithmetic of key generation:

| | Schoolbook | NTT + Montgomery | Ours | vs schoolbook | vs NTT + Montgomery |
| --- | --- | --- | --- | --- | --- |
| ML-KEM-512 | 2.195 | 0.0145 | 0.0117 | 188x | 1.2x |
| ML-KEM-768 | 6.303 | 0.0239 | 0.0182 | 346x | 1.3x |
| ML-KEM-1024 | 11.239 | 0.0325 | 0.0235 | 478x | 1.4x |

Full operations, with the speedup over `mlkem` 2.3.1 in brackets:

| | Generate | Encapsulate | known key | Decapsulate | known key |
| --- | --- | --- | --- | --- | --- |
| ML-KEM-512 | 0.132 (2.6x) | 0.129 (3.4x) | 0.053 | 0.162 (2.7x) | 0.086 |
| ML-KEM-768 | 0.176 (3.5x) | 0.182 (3.9x) | 0.053 | 0.232 (3.2x) | 0.098 |
| ML-KEM-1024 | 0.270 (3.4x) | 0.271 (4.0x) | 0.067 | 0.334 (3.5x) | 0.125 |

How to read these:

- The first two columns of the first table are rebuilt from the paper's description, because its original
  code isn't in this repository. The paper reports 125 ms and 72 ms for Kyber512 on unstated hardware, so
  the absolute numbers can't be compared.
- With the arithmetic this fast, hashing is about 85% of key generation. Lazy reduction therefore speeds up
  the arithmetic by 1.2 to 1.4 times but the whole operation by only a few percent in Node. A faster Keccak
  is the next thing worth optimizing.
- Browsers differ. In a Chromium-based one (the console's Kyber tab), lazy reduction made the arithmetic
  1.9 to 2.1 times faster and all of key generation about 1.3 times faster.

## Timing leaks

`npm run bench:kyber` also compares decapsulation of a valid ciphertext with forged ones, 20,000 of each, in
the style of dudect. |t| was at most 1.3 across the runs above, where 4.5 would suggest a leak. That is
evidence, not proof: JavaScript engines give no constant-time guarantee, and this checks one kind of leak.
