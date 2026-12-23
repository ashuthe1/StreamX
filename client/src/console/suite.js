import { createApi } from '../lib/api';
import { BOT } from '../lib/session';
import { createTestUser, deferred } from './testUser';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function status(promise) {
  try {
    await promise;
    return 200;
  } catch (e) {
    return e.status;
  }
}

async function online(ctx, name) {
  const inbox = [];
  const waiting = [];
  const ready = deferred(10000, `${name} to connect`);
  const user = await createTestUser(name, (type, data) => {
    if (type === 'ready') ready.resolve(data);
    if (type !== 'message' || data.from === user.username) return;
    inbox.push(data);
    waiting.splice(0).forEach(check => check());
  });
  ctx.push(user.session);
  await user.session.start();
  const { server } = await ready.promise;
  const receive = (match, ms = 10000) => {
    const { promise, resolve } = deferred(ms, 'the message');
    const check = () => {
      const found = inbox.find(match);
      if (found) resolve(found);
      else waiting.push(check);
    };
    check();
    return promise;
  };
  return { ...user, server, receive };
}

async function historyWith(user, peer, count) {
  for (let i = 0; i < 40; i += 1) {
    const messages = await user.session.history(peer);
    if (messages.length >= count) return messages;
    await new Promise(done => setTimeout(done, 200));
  }
  throw new Error(`History never reached ${count} message(s)`);
}

export const CHECKS = [
  ['Wrong passwords and missing sessions are refused', async ctx => {
    const user = await online(ctx, 'lara');
    const guest = createApi(null);
    assert((await status(guest.post('/login', { username: user.username, password: 'nope-nope' }))) === 401, 'Wrong password was accepted');
    assert((await status(guest.get('/contacts'))) === 401, 'Contacts were readable without a session');
    return 'Both returned 401';
  }],
  ['A message arrives and decrypts', async ctx => {
    const [a, b] = await Promise.all([online(ctx, 'ashutosh'), online(ctx, 'misa')]);
    const started = performance.now();
    const { message, sent } = a.session.send(b.username, { text: 'hello ✓' });
    await sent;
    const got = await b.receive(m => m.uid === message.uid);
    assert(got.text === 'hello ✓', `Decrypted to ${got.text}`);
    assert(!got.raw.message, 'Plaintext reached the server');
    return `${a.server} to ${b.server} in ${Math.round(performance.now() - started)} ms`;
  }],
  ['Lara cannot read what Ashutosh sends Misa', async ctx => {
    const [a, b, lara] = await Promise.all([online(ctx, 'ashutosh'), online(ctx, 'misa'), online(ctx, 'lara')]);
    const { message, sent } = a.session.send(b.username, { text: 'private' });
    await sent;
    const got = await b.receive(m => m.uid === message.uid);
    assert((await lara.session.open(got.raw)).locked, "Lara decrypted Misa's message");
    assert((await lara.session.history(a.username)).length === 0, 'Lara could list the chat');
    return "Lara's key fails and her history is empty";
  }],
  ['Offline users catch up from history', async ctx => {
    const [a, b] = await Promise.all([online(ctx, 'ashutosh'), online(ctx, 'misa')]);
    b.session.socket.close();
    b.session.stop();
    const texts = ['one', 'two', 'three'];
    for (const text of texts) await a.session.send(b.username, { text }).sent;
    const read = (await historyWith(b, a.username, 3)).map(m => m.text);
    assert(read.join() === texts.join(), `Got ${read.join()}`);
    const own = (await historyWith(a, b.username, 3)).map(m => m.text);
    assert(own.join() === texts.join(), 'The sender could not read their own copies');
    return '3 messages, in order, readable by both sides';
  }],
  ['Rapid messages keep their order', async ctx => {
    const [a, b] = await Promise.all([online(ctx, 'ashutosh'), online(ctx, 'misa')]);
    const texts = Array.from({ length: 20 }, (_, i) => `#${i + 1}`);
    await Promise.all(texts.map(text => a.session.send(b.username, { text }).sent));
    const read = (await historyWith(b, a.username, texts.length)).map(m => m.text);
    assert(read.join() === texts.join(), `Got ${read.join()}`);
    return '20 sent at once, stored in order';
  }],
  ['Files survive the round trip', async ctx => {
    const [a, b] = await Promise.all([online(ctx, 'ashutosh'), online(ctx, 'misa')]);
    const bytes = crypto.getRandomValues(new Uint8Array(50000));
    const file = await a.session.uploadFile(new File([bytes], 'photo.bin'));
    const { message, sent } = a.session.send(b.username, { file });
    await sent;
    const got = await b.receive(m => m.uid === message.uid);
    const stored = await b.api.download(`/files/${got.file.id}`);
    assert(stored.length !== bytes.length, 'The server stored the file unencrypted');
    const opened = new Uint8Array(await (await b.session.downloadFile(got.file)).arrayBuffer());
    assert(opened.length === bytes.length && opened.every((x, i) => x === bytes[i]), 'Contents changed');
    return '50 KB, identical after decryption';
  }],
  ['Jarvis replies to the sender', async ctx => {
    const a = await online(ctx, 'ashutosh');
    await a.session.send(BOT, { text: 'Say hello' }).sent;
    const reply = await a.receive(m => m.from === BOT, 25000);
    return `“${reply.text.slice(0, 80)}”`;
  }],
];

export async function runCheck(run) {
  const sessions = [];
  const started = performance.now();
  try {
    const detail = await run(sessions);
    return { state: 'passed', detail, ms: performance.now() - started };
  } catch (e) {
    return { state: 'failed', detail: e.message, ms: performance.now() - started };
  } finally {
    sessions.forEach(session => session.stop());
  }
}
