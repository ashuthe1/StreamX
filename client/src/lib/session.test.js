/** @jest-environment node */
import { decryptWith, generateKeys, toBase64 } from './crypto';
import { ChatSession } from './session';

async function connected(delays) {
  const keys = await generateKeys();
  const session = new ChatSession({
    username: 'alice',
    api: {
      async get() {
        await new Promise(done => setTimeout(done, delays.shift() || 0));
        return { public_key: toBase64(keys.publicKey) };
      },
    },
  });
  const frames = [];
  Object.assign(session, { keys, ready: true, socket: { send: frame => frames.push(JSON.parse(frame)), close() {} } });
  return { session, keys, frames };
}

const settled = ms => new Promise(done => setTimeout(done, ms));

test('messages leave in the order they were sent, even if a key lookup is slow', async () => {
  const { session, keys, frames } = await connected([80, 0, 0]);
  for (const text of ['one', 'two', 'three']) session.send('bob', { text }).sent.catch(() => {});
  await settled(300);
  const texts = await Promise.all(frames.map(f => decryptWith(keys.privateKey, f.chat).then(t => JSON.parse(t).text)));
  expect(texts).toEqual(['one', 'two', 'three']);
  session.stop();
});

test('a message fails when the connection drops before the ack', async () => {
  const { session } = await connected([]);
  const { sent } = session.send('bob', { text: 'hi' });
  setTimeout(() => session.failPending('Connection lost'), 150);
  await expect(sent).rejects.toThrow('Connection lost');
});
