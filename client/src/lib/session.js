import { decryptFile, decryptWith, encryptFile, encryptFor, fromBase64 } from './crypto';
import { browserStore, ensureKeys } from './keys';

const WS_URL = import.meta.env.REACT_APP_WS_URL || 'ws://localhost:3001';
const ACK_TIMEOUT = 10000;

export const BOT = 'ChatBot';
export const BOT_NAME = 'Jarvis';

export const displayName = username => (username === BOT ? BOT_NAME : username);
export const MAX_FILE_SIZE = 25 * 1024 * 1024;

function parsePayload(text) {
  try {
    const payload = JSON.parse(text);
    if (payload && payload.v === 1) return { text: payload.text, file: payload.file };
  } catch {
    // Messages from before payloads were wrapped are plain text.
  }
  return { text };
}

// One signed-in user: their keys, socket and encryption. Everything that
// happens is reported through onEvent(type, data).
export class ChatSession {
  constructor({ api, username, store = browserStore, onEvent = () => {} }) {
    this.api = api;
    this.username = username;
    this.store = store;
    this.onEvent = onEvent;
    this.pending = new Map();
    this.outbox = Promise.resolve();
    this.peerKeys = new Map();
    this.attempts = 0;
    this.stopped = false;
  }

  async start() {
    const { keys, replaced } = await ensureKeys(this.api, this.username, this.store);
    this.keys = keys;
    if (replaced) this.emit('keys-replaced');
    await this.connect();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
    if (this.socket) this.socket.close();
    this.failPending('Connection closed');
  }

  emit(type, data) {
    if (!this.stopped) this.onEvent(type, data);
  }

  async connect() {
    if (this.stopped) return;
    this.emit('status', 'connecting');
    let token;
    try {
      ({ token } = await this.api.get('/ws-token'));
    } catch (error) {
      if (error.status === 401) this.emit('signed-out');
      else this.reconnect();
      return;
    }
    if (this.stopped) return;

    const socket = new WebSocket(WS_URL);
    this.socket = socket;
    socket.onopen = () => socket.send(JSON.stringify({ type: 'bootup', token }));
    socket.onmessage = event => this.receive(JSON.parse(event.data));
    socket.onclose = () => {
      this.ready = false;
      this.failPending('Connection lost before the server confirmed it');
      if (!this.stopped) this.reconnect();
    };
  }

  reconnect() {
    this.emit('status', 'offline');
    const delay = Math.min(1000 * 2 ** this.attempts, 15000);
    this.attempts += 1;
    this.retry = setTimeout(() => this.connect(), delay);
  }

  async receive({ type, data }) {
    switch (type) {
      case 'ready':
        this.ready = true;
        this.attempts = 0;
        if (this.watching) this.watch();
        this.emit('status', 'online');
        this.emit('ready', data);
        break;
      case 'chat':
      case 'self_copy':
        this.emit('message', await this.open(data));
        break;
      case 'ack':
        this.settle(data.uid, pending => pending.resolve(data));
        break;
      case 'error':
        if (data.uid && this.pending.has(data.uid)) {
          this.settle(data.uid, pending => pending.reject(new Error(data.message)));
        } else {
          this.emit('error', data.message);
        }
        break;
      default:
        this.emit(type, data);
    }
  }

  watch() {
    this.watching = true;
    if (this.ready) this.socket.send(JSON.stringify({ type: 'watch' }));
  }

  // Decrypts a stored or live message into what the UI shows.
  async open(raw) {
    const message = { uid: raw.uid || `id-${raw.from}-${raw.id}`, from: raw.from, to: raw.to, raw };
    // Rows written by older versions have second precision.
    message.timestamp = raw.timestamp < 1e12 ? raw.timestamp * 1000 : raw.timestamp;
    if (raw.message) return { ...message, text: raw.message };
    try {
      const started = performance.now();
      const payload = parsePayload(await decryptWith(this.keys.privateKey, raw));
      return { ...message, ...payload, cryptoMs: performance.now() - started };
    } catch {
      return { ...message, locked: true };
    }
  }

  async history(peer) {
    const { chats } = await this.api.get(`/history?with=${encodeURIComponent(peer)}`);
    return Promise.all(chats.map(chat => this.open(chat)));
  }

  // Builds the message synchronously so the UI can show it while `sent` is pending.
  send(to, payload) {
    const message = {
      uid: crypto.randomUUID(),
      from: this.username,
      to,
      timestamp: Date.now(),
      ...payload,
    };
    return { message, sent: this.transmit(message, payload) };
  }

  // Encryption runs in parallel, but messages leave in the order they were sent.
  async transmit(message, payload) {
    const previous = this.outbox;
    const sealing = this.seal(message.to, payload);
    this.outbox = Promise.allSettled([previous, sealing]);
    const [sealed] = await Promise.all([sealing, previous]);
    return { ...(await this.deliver(message, sealed)), cryptoMs: sealed.cryptoMs, raw: sealed.content };
  }

  async seal(to, payload) {
    if (!this.ready) throw new Error("You're offline");
    const wrapped = JSON.stringify({ v: 1, ...payload });
    let started = performance.now();

    let content;
    if (to === BOT) {
      content = { message: payload.text };
    } else {
      const { public_key: key } = await this.api.get(`/public-key?user=${encodeURIComponent(to)}`);
      started = performance.now();
      // Reusing the same bytes lets the KEM reuse the expanded key.
      if (!this.peerKeys.has(key)) this.peerKeys.set(key, fromBase64(key));
      content = await encryptFor(this.peerKeys.get(key), wrapped);
    }
    const selfCopy = await encryptFor(this.keys.publicKey, wrapped);
    return { content, selfCopy, cryptoMs: performance.now() - started };
  }

  deliver({ uid, to }, { content, selfCopy }) {
    if (!this.ready) throw new Error("You're offline");
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => this.settle(uid, () => reject(new Error('The server did not confirm it'))),
        ACK_TIMEOUT
      );
      this.pending.set(uid, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ type: 'message', chat: { uid, to, ...content }, self_copy: selfCopy }));
    });
  }

  settle(uid, finish) {
    const pending = this.pending.get(uid);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(uid);
    finish(pending);
  }

  failPending(reason) {
    for (const uid of [...this.pending.keys()]) {
      this.settle(uid, pending => pending.reject(new Error(reason)));
    }
  }

  async uploadFile(file) {
    if (file.size > MAX_FILE_SIZE) throw new Error('Files can be up to 25 MB');
    const { data, key, iv } = await encryptFile(new Uint8Array(await file.arrayBuffer()));
    const { id } = await this.api.upload('/files', new Blob([data]));
    return { id, key, iv, name: file.name, size: file.size, type: file.type };
  }

  async downloadFile(file) {
    const bytes = await decryptFile(await this.api.download(`/files/${file.id}`), file);
    return new Blob([bytes], { type: 'application/octet-stream' });
  }
}
