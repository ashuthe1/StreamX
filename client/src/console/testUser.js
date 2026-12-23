import { createApi } from '../lib/api';
import { memoryStore } from '../lib/keys';
import { ChatSession } from '../lib/session';

const anonymous = createApi(null);

export const suffix = () => crypto.randomUUID().slice(0, 6);

// Throwaway accounts: the password and keys only ever live in this tab.
export async function createTestUser(name, onEvent) {
  const username = `${name}-${suffix()}`;
  const password = crypto.randomUUID();
  const { token } = await anonymous.post('/register', { username, password });
  const api = createApi(token);
  return { username, password, api, session: new ChatSession({ api, username, store: memoryStore, onEvent }) };
}

export function deferred(ms, what) {
  let resolve;
  const promise = new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error(`Timed out waiting for ${what}`)), ms);
    resolve = value => {
      clearTimeout(timer);
      ok(value);
    };
  });
  promise.catch(() => {});
  return { promise, resolve };
}
