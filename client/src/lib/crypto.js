import { MlKem768 } from 'mlkem';

const kem = new MlKem768();

export function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function fromBase64(text) {
  return Uint8Array.from(atob(text), c => c.charCodeAt(0));
}

export async function generateKeys() {
  const [publicKey, privateKey] = await kem.generateKeyPair();
  return { publicKey, privateKey };
}

async function aesEncrypt(bytes, rawKey) {
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { data: new Uint8Array(data), iv };
}

async function aesDecrypt(bytes, iv, rawKey) {
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, bytes));
}

export async function encryptFor(publicKey, text) {
  const [encapsulated, secret] = await kem.encap(publicKey);
  const { data, iv } = await aesEncrypt(new TextEncoder().encode(text), secret);
  return {
    encapsulated_key: toBase64(encapsulated),
    encrypted_message: toBase64(data),
    iv: toBase64(iv),
  };
}

export async function decryptWith(privateKey, message) {
  const secret = await kem.decap(fromBase64(message.encapsulated_key), privateKey);
  const bytes = await aesDecrypt(fromBase64(message.encrypted_message), fromBase64(message.iv), secret);
  return new TextDecoder().decode(bytes);
}

export async function encryptFile(bytes) {
  const key = crypto.getRandomValues(new Uint8Array(32));
  const { data, iv } = await aesEncrypt(bytes, key);
  return { data, key: toBase64(key), iv: toBase64(iv) };
}

export function decryptFile(bytes, { key, iv }) {
  return aesDecrypt(bytes, fromBase64(iv), fromBase64(key));
}

// Short enough to read out loud when comparing keys.
export async function fingerprint(publicKey) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', publicKey));
  const hex = [...hash.slice(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return hex.match(/.{4}/g).join(' ');
}
