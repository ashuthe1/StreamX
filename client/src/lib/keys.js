import { fromBase64, generateKeys, toBase64 } from './crypto';

const PUBLIC_KEY_SIZE = 1184;
const PRIVATE_KEY_SIZE = 2400;

const storageKey = username => `streamx:keys:${username}`;

const encode = keys => ({ publicKey: toBase64(keys.publicKey), privateKey: toBase64(keys.privateKey) });

function decode(raw) {
  const keys = { publicKey: fromBase64(raw.publicKey), privateKey: fromBase64(raw.privateKey) };
  if (keys.publicKey.length !== PUBLIC_KEY_SIZE || keys.privateKey.length !== PRIVATE_KEY_SIZE) {
    throw new Error('not an ML-KEM-768 key pair');
  }
  return keys;
}

export const browserStore = {
  load(username) {
    const saved = localStorage.getItem(storageKey(username));
    return saved ? decode(JSON.parse(saved)) : null;
  },
  save(username, keys) {
    localStorage.setItem(storageKey(username), JSON.stringify(encode(keys)));
  },
};

export const memoryStore = { load: () => null, save() {} };

// Older versions kept one key pair per browser. Only adopt it if it's the one
// this user registered.
function legacyKeys(registered) {
  const publicKey = localStorage.getItem('publicKey');
  const privateKey = localStorage.getItem('privateKey');
  return privateKey && publicKey && publicKey === registered ? decode({ publicKey, privateKey }) : null;
}

export async function ensureKeys(api, username, store) {
  const { public_key: registered } = await api.get('/me');
  let keys = store.load(username) || legacyKeys(registered);
  const replaced = !keys && Boolean(registered);
  if (!keys) keys = await generateKeys();
  store.save(username, keys);
  if (toBase64(keys.publicKey) !== registered) {
    await api.put('/public-key', { public_key: toBase64(keys.publicKey) });
  }
  return { keys, replaced };
}

export async function replaceKeys(api, username, keys) {
  await api.put('/public-key', { public_key: toBase64(keys.publicKey) });
  browserStore.save(username, keys);
}

export function exportKeys(username, keys) {
  const blob = new Blob([JSON.stringify(encode(keys), null, 2)], { type: 'application/json' });
  downloadBlob(blob, `streamx-keys-${username}.json`);
}

export async function readKeyFile(file) {
  try {
    return decode(JSON.parse(await file.text()));
  } catch {
    throw new Error("That file isn't a StreamX key backup.");
  }
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
