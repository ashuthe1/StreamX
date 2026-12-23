import { keyGenerationSteps } from './baselines.js';
import { mlKem1024, mlKem512, mlKem768 } from './index.js';

const SETS = [
  { kem: mlKem512, k: 2, eta: 3 },
  { kem: mlKem768, k: 3, eta: 2 },
  { kem: mlKem1024, k: 4, eta: 2 },
];
const ROUNDS = 4;
const BATCH_MS = 4;

function runFor(run, duration) {
  const end = performance.now() + duration;
  let calls = 0;
  while (performance.now() < end) {
    run();
    calls += 1;
  }
  return calls;
}

function medianTime(run, batch, duration) {
  const samples = [];
  const end = performance.now() + duration;
  while (performance.now() < end || samples.length < 3) {
    const start = performance.now();
    for (let i = 0; i < batch; i += 1) run();
    samples.push((performance.now() - start) / batch);
  }
  return samples.sort((a, b) => a - b)[samples.length >> 1];
}

// Times each task in milliseconds. Tasks take turns so that a busy moment on
// the machine hits all of them, and the quietest round counts. Batches make up
// for browsers rounding their clocks.
export async function measureTogether(tasks, duration = 60) {
  const entries = Object.entries(tasks).map(([name, run]) => ({
    name, run, best: Infinity, batch: Math.max(1, Math.ceil((runFor(run, duration) * BATCH_MS) / duration)),
  }));
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const entry of entries) {
      entry.best = Math.min(entry.best, medianTime(entry.run, entry.batch, duration));
      await new Promise(done => setTimeout(done));
    }
  }
  return Object.fromEntries(entries.map(({ name, best }) => [name, best]));
}

export async function runBenchmark({ onProgress = () => {}, duration } = {}) {
  const results = [];
  for (const { kem, k, eta } of SETS) {
    const steps = ['schoolbook', 'paper', 'ours'].map(variant => [variant, keyGenerationSteps(variant, k, eta)]);
    const { publicKey, privateKey } = kem.generateKeyPair();
    const { ciphertext } = kem.encapsulate(publicKey);
    results.push({
      name: kem.name,
      arithmetic: await measureTogether(Object.fromEntries(steps.map(([name, s]) => [name, () => s.arithmetic()])), duration),
      keygen: await measureTogether(Object.fromEntries(steps.map(([name, s]) => [name, s.full])), duration),
      operations: await measureTogether({
        generate: () => kem.generateKeyPair(),
        encapsulate: () => kem.encapsulate(publicKey.slice()),
        encapsulateAgain: () => kem.encapsulate(publicKey),
        decapsulate: () => kem.decapsulate(ciphertext, privateKey.slice()),
        decapsulateAgain: () => kem.decapsulate(ciphertext, privateKey),
      }, duration),
    });
    onProgress([...results]);
  }
  return results;
}
