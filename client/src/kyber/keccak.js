// Keccak-f[1600], the permutation behind SHA-3 and SHAKE (FIPS 202).
//
// JavaScript has no fast 64-bit integers, so each of the 25 lanes is a pair of
// 32-bit words: from[2 * i] is the low half of lane i, from[2 * i + 1] the high.
// The round is unrolled and writes one row at a time into a second array, which
// keeps few enough values alive for the engine to hold them in registers.

const ROUNDS = 24;
const LOW = new Int32Array(ROUNDS);
const HIGH = new Int32Array(ROUNDS);

// Round constants come from a linear feedback shift register.
for (let round = 0, lfsr = 1; round < ROUNDS; round += 1) {
  for (let j = 0; j < 7; j += 1) {
    const bit = (1 << j) - 1;
    if (lfsr & 1) (bit < 32 ? LOW : HIGH)[round] |= 1 << (bit & 31);
    lfsr = lfsr & 0x80 ? (lfsr << 1) ^ 0x171 : lfsr << 1;
  }
}

function permuteOnce(from, to, round) {
  // Theta: the parity of each column, then what to add to every lane in it.
  const lowParity0 = from[0] ^ from[10] ^ from[20] ^ from[30] ^ from[40];
  const lowParity1 = from[2] ^ from[12] ^ from[22] ^ from[32] ^ from[42];
  const lowParity2 = from[4] ^ from[14] ^ from[24] ^ from[34] ^ from[44];
  const lowParity3 = from[6] ^ from[16] ^ from[26] ^ from[36] ^ from[46];
  const lowParity4 = from[8] ^ from[18] ^ from[28] ^ from[38] ^ from[48];
  const highParity0 = from[1] ^ from[11] ^ from[21] ^ from[31] ^ from[41];
  const highParity1 = from[3] ^ from[13] ^ from[23] ^ from[33] ^ from[43];
  const highParity2 = from[5] ^ from[15] ^ from[25] ^ from[35] ^ from[45];
  const highParity3 = from[7] ^ from[17] ^ from[27] ^ from[37] ^ from[47];
  const highParity4 = from[9] ^ from[19] ^ from[29] ^ from[39] ^ from[49];
  const lowDelta0 = lowParity4 ^ ((lowParity1 << 1) | (highParity1 >>> 31));
  const highDelta0 = highParity4 ^ ((highParity1 << 1) | (lowParity1 >>> 31));
  const lowDelta1 = lowParity0 ^ ((lowParity2 << 1) | (highParity2 >>> 31));
  const highDelta1 = highParity0 ^ ((highParity2 << 1) | (lowParity2 >>> 31));
  const lowDelta2 = lowParity1 ^ ((lowParity3 << 1) | (highParity3 >>> 31));
  const highDelta2 = highParity1 ^ ((highParity3 << 1) | (lowParity3 >>> 31));
  const lowDelta3 = lowParity2 ^ ((lowParity4 << 1) | (highParity4 >>> 31));
  const highDelta3 = highParity2 ^ ((highParity4 << 1) | (lowParity4 >>> 31));
  const lowDelta4 = lowParity3 ^ ((lowParity0 << 1) | (highParity0 >>> 31));
  const highDelta4 = highParity3 ^ ((highParity0 << 1) | (lowParity0 >>> 31));

  // Rho, pi and chi: rotate the lanes, gather a row, combine it.
  let low0, low1, low2, low3, low4, high0, high1, high2, high3, high4, low, high;

  low0 = from[0] ^ lowDelta0;
  high0 = from[1] ^ highDelta0;
  low = from[12] ^ lowDelta1;
  high = from[13] ^ highDelta1;
  low1 = (high << 12) | (low >>> 20);
  high1 = (low << 12) | (high >>> 20);
  low = from[24] ^ lowDelta2;
  high = from[25] ^ highDelta2;
  low2 = (high << 11) | (low >>> 21);
  high2 = (low << 11) | (high >>> 21);
  low = from[36] ^ lowDelta3;
  high = from[37] ^ highDelta3;
  low3 = (low << 21) | (high >>> 11);
  high3 = (high << 21) | (low >>> 11);
  low = from[48] ^ lowDelta4;
  high = from[49] ^ highDelta4;
  low4 = (low << 14) | (high >>> 18);
  high4 = (high << 14) | (low >>> 18);
  to[0] = low0 ^ (~low1 & low2) ^ LOW[round];
  to[1] = high0 ^ (~high1 & high2) ^ HIGH[round];
  to[2] = low1 ^ (~low2 & low3);
  to[3] = high1 ^ (~high2 & high3);
  to[4] = low2 ^ (~low3 & low4);
  to[5] = high2 ^ (~high3 & high4);
  to[6] = low3 ^ (~low4 & low0);
  to[7] = high3 ^ (~high4 & high0);
  to[8] = low4 ^ (~low0 & low1);
  to[9] = high4 ^ (~high0 & high1);

  low = from[6] ^ lowDelta3;
  high = from[7] ^ highDelta3;
  low0 = (low << 28) | (high >>> 4);
  high0 = (high << 28) | (low >>> 4);
  low = from[18] ^ lowDelta4;
  high = from[19] ^ highDelta4;
  low1 = (low << 20) | (high >>> 12);
  high1 = (high << 20) | (low >>> 12);
  low = from[20] ^ lowDelta0;
  high = from[21] ^ highDelta0;
  low2 = (low << 3) | (high >>> 29);
  high2 = (high << 3) | (low >>> 29);
  low = from[32] ^ lowDelta1;
  high = from[33] ^ highDelta1;
  low3 = (high << 13) | (low >>> 19);
  high3 = (low << 13) | (high >>> 19);
  low = from[44] ^ lowDelta2;
  high = from[45] ^ highDelta2;
  low4 = (high << 29) | (low >>> 3);
  high4 = (low << 29) | (high >>> 3);
  to[10] = low0 ^ (~low1 & low2);
  to[11] = high0 ^ (~high1 & high2);
  to[12] = low1 ^ (~low2 & low3);
  to[13] = high1 ^ (~high2 & high3);
  to[14] = low2 ^ (~low3 & low4);
  to[15] = high2 ^ (~high3 & high4);
  to[16] = low3 ^ (~low4 & low0);
  to[17] = high3 ^ (~high4 & high0);
  to[18] = low4 ^ (~low0 & low1);
  to[19] = high4 ^ (~high0 & high1);

  low = from[2] ^ lowDelta1;
  high = from[3] ^ highDelta1;
  low0 = (low << 1) | (high >>> 31);
  high0 = (high << 1) | (low >>> 31);
  low = from[14] ^ lowDelta2;
  high = from[15] ^ highDelta2;
  low1 = (low << 6) | (high >>> 26);
  high1 = (high << 6) | (low >>> 26);
  low = from[26] ^ lowDelta3;
  high = from[27] ^ highDelta3;
  low2 = (low << 25) | (high >>> 7);
  high2 = (high << 25) | (low >>> 7);
  low = from[38] ^ lowDelta4;
  high = from[39] ^ highDelta4;
  low3 = (low << 8) | (high >>> 24);
  high3 = (high << 8) | (low >>> 24);
  low = from[40] ^ lowDelta0;
  high = from[41] ^ highDelta0;
  low4 = (low << 18) | (high >>> 14);
  high4 = (high << 18) | (low >>> 14);
  to[20] = low0 ^ (~low1 & low2);
  to[21] = high0 ^ (~high1 & high2);
  to[22] = low1 ^ (~low2 & low3);
  to[23] = high1 ^ (~high2 & high3);
  to[24] = low2 ^ (~low3 & low4);
  to[25] = high2 ^ (~high3 & high4);
  to[26] = low3 ^ (~low4 & low0);
  to[27] = high3 ^ (~high4 & high0);
  to[28] = low4 ^ (~low0 & low1);
  to[29] = high4 ^ (~high0 & high1);

  low = from[8] ^ lowDelta4;
  high = from[9] ^ highDelta4;
  low0 = (low << 27) | (high >>> 5);
  high0 = (high << 27) | (low >>> 5);
  low = from[10] ^ lowDelta0;
  high = from[11] ^ highDelta0;
  low1 = (high << 4) | (low >>> 28);
  high1 = (low << 4) | (high >>> 28);
  low = from[22] ^ lowDelta1;
  high = from[23] ^ highDelta1;
  low2 = (low << 10) | (high >>> 22);
  high2 = (high << 10) | (low >>> 22);
  low = from[34] ^ lowDelta2;
  high = from[35] ^ highDelta2;
  low3 = (low << 15) | (high >>> 17);
  high3 = (high << 15) | (low >>> 17);
  low = from[46] ^ lowDelta3;
  high = from[47] ^ highDelta3;
  low4 = (high << 24) | (low >>> 8);
  high4 = (low << 24) | (high >>> 8);
  to[30] = low0 ^ (~low1 & low2);
  to[31] = high0 ^ (~high1 & high2);
  to[32] = low1 ^ (~low2 & low3);
  to[33] = high1 ^ (~high2 & high3);
  to[34] = low2 ^ (~low3 & low4);
  to[35] = high2 ^ (~high3 & high4);
  to[36] = low3 ^ (~low4 & low0);
  to[37] = high3 ^ (~high4 & high0);
  to[38] = low4 ^ (~low0 & low1);
  to[39] = high4 ^ (~high0 & high1);

  low = from[4] ^ lowDelta2;
  high = from[5] ^ highDelta2;
  low0 = (high << 30) | (low >>> 2);
  high0 = (low << 30) | (high >>> 2);
  low = from[16] ^ lowDelta3;
  high = from[17] ^ highDelta3;
  low1 = (high << 23) | (low >>> 9);
  high1 = (low << 23) | (high >>> 9);
  low = from[28] ^ lowDelta4;
  high = from[29] ^ highDelta4;
  low2 = (high << 7) | (low >>> 25);
  high2 = (low << 7) | (high >>> 25);
  low = from[30] ^ lowDelta0;
  high = from[31] ^ highDelta0;
  low3 = (high << 9) | (low >>> 23);
  high3 = (low << 9) | (high >>> 23);
  low = from[42] ^ lowDelta1;
  high = from[43] ^ highDelta1;
  low4 = (low << 2) | (high >>> 30);
  high4 = (high << 2) | (low >>> 30);
  to[40] = low0 ^ (~low1 & low2);
  to[41] = high0 ^ (~high1 & high2);
  to[42] = low1 ^ (~low2 & low3);
  to[43] = high1 ^ (~high2 & high3);
  to[44] = low2 ^ (~low3 & low4);
  to[45] = high2 ^ (~high3 & high4);
  to[46] = low3 ^ (~low4 & low0);
  to[47] = high3 ^ (~high4 & high0);
  to[48] = low4 ^ (~low0 & low1);
  to[49] = high4 ^ (~high0 & high1);
}

export function keccakF(state, scratch) {
  for (let round = 0; round < ROUNDS; round += 2) {
    permuteOnce(state, scratch, round);
    permuteOnce(scratch, state, round + 1);
  }
}
