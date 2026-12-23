// npm run bench:kyber
import { MlKem1024, MlKem512, MlKem768 } from 'mlkem';
import { runBenchmark } from '../src/kyber/benchmark.js';
import { mlKem768 } from '../src/kyber/index.js';

const ms = value => Number(value.toFixed(4));
const times = value => `${value.toFixed(1)}x`;

async function libraryTimes(kem) {
  const time = async run => {
    for (let i = 0; i < 200; i += 1) await run();
    const samples = [];
    for (let i = 0; i < 400; i += 1) {
      const start = performance.now();
      await run();
      samples.push(performance.now() - start);
    }
    return samples.sort((a, b) => a - b)[200];
  };
  const [publicKey, privateKey] = await kem.generateKeyPair();
  const [ciphertext] = await kem.encap(publicKey);
  return [await time(() => kem.generateKeyPair()), await time(() => kem.encap(publicKey)), await time(() => kem.decap(ciphertext, privateKey))];
}

// Fixed-versus-random timing test in the style of dudect: the same private key
// decapsulates one valid ciphertext and many forged ones, interleaved.
// |t| above 4.5 would be evidence of a leak. A low value is not proof of none.
function timingLeak(pairs = 20000) {
  const { publicKey, privateKey } = mlKem768.generateKeyPair();
  const { ciphertext } = mlKem768.encapsulate(publicKey);
  const forged = Array.from({ length: 64 }, () => crypto.getRandomValues(new Uint8Array(ciphertext.length)));
  const copies = Array.from({ length: 64 }, () => ciphertext.slice());
  const samples = [[], []];
  for (let i = 0; i < pairs + 2000; i += 1) {
    const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
    for (const kind of order) {
      const input = (kind ? forged : copies)[i % 64];
      const start = performance.now();
      mlKem768.decapsulate(input, privateKey);
      const took = performance.now() - start;
      if (i >= 2000) samples[kind].push(took);
    }
  }
  const limit = [...samples[0], ...samples[1]].sort((a, b) => a - b)[Math.floor(pairs * 2 * 0.9)];
  const stats = samples.map(all => {
    const kept = all.filter(x => x <= limit);
    const mean = kept.reduce((a, b) => a + b, 0) / kept.length;
    return { mean, n: kept.length, variance: kept.reduce((a, b) => a + (b - mean) ** 2, 0) / (kept.length - 1) };
  });
  const t = (stats[0].mean - stats[1].mean) / Math.sqrt(stats[0].variance / stats[0].n + stats[1].variance / stats[1].n);
  return { valid: ms(stats[0].mean), forged: ms(stats[1].mean), t: Number(t.toFixed(2)) };
}

console.log(`Node ${process.version}, ${process.arch}. Times are medians in milliseconds.\n`);
const results = await runBenchmark();
for (const field of ['arithmetic', 'keygen']) {
  console.log(field === 'arithmetic' ? 'Polynomial arithmetic of key generation' : 'Key generation without encoding');
  console.table(Object.fromEntries(results.map(({ name, [field]: r }) => [name, {
    schoolbook: ms(r.schoolbook), paper: ms(r.paper), ours: ms(r.ours),
    'vs schoolbook': times(r.schoolbook / r.ours), 'vs paper': times(r.paper / r.ours),
  }])));
}
const library = [new MlKem512(), new MlKem768(), new MlKem1024()];
const rows = {};
for (let i = 0; i < 3; i += 1) {
  const o = results[i].operations;
  const [generate, encapsulate, decapsulate] = await libraryTimes(library[i]);
  rows[`${results[i].name} generate`] = { ours: ms(o.generate), 'ours, known key': '', mlkem: ms(generate), speedup: times(generate / o.generate) };
  rows[`${results[i].name} encapsulate`] = { ours: ms(o.encapsulate), 'ours, known key': ms(o.encapsulateAgain), mlkem: ms(encapsulate), speedup: times(encapsulate / o.encapsulate) };
  rows[`${results[i].name} decapsulate`] = { ours: ms(o.decapsulate), 'ours, known key': ms(o.decapsulateAgain), mlkem: ms(decapsulate), speedup: times(decapsulate / o.decapsulate) };
}
console.log('Full operations against the mlkem 2.3.1 library');
console.table(rows);
console.log('Decapsulation timing, valid against forged ciphertexts');
console.table([timingLeak(), timingLeak(), timingLeak()]);
