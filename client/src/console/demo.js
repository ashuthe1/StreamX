// The two people in the console, left and right.
export const IDS = ['ashutosh', 'misa'];
export const otherOf = id => IDS.find(other => other !== id);
export const nameOf = id => id[0].toUpperCase() + id.slice(1);

export const SCRIPT = [
  ['ashutosh', 'Hey Misa, did you get my last note?'],
  ['misa', 'Just did! The servers only saw noise, right?'],
  ['ashutosh', 'Right. It was locked in my browser with our own Kyber.'],
  ['misa', 'So nobody in between can read this?'],
  ['ashutosh', 'Nobody. Not even the database.'],
  ['misa', 'Love it. Dinner at 8 then, and keep it secret 😄'],
  ['ashutosh', 'Deal. See you at 8!'],
];

const pause = (ms, signal) =>
  new Promise(resolve => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

export async function playDemo(send, signal) {
  for (const [id, text] of SCRIPT) {
    await pause(600 + text.length * 32, signal);
    if (signal.aborted) return;
    await send(id, { text });
  }
}
