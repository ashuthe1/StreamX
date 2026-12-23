import { BOT } from '../lib/session';

const ms = value => `${value.toFixed(1)} ms`;

// Collects everything known about one message: what each server traced and
// what the two browsers measured.
export function describe(uid, traces, users) {
  const own = traces.filter(t => t.uid === uid);
  const stages = {};
  const start = own.length ? Math.min(...own.map(t => t.at)) : 0;
  for (const t of own) if (!stages[t.stage]) stages[t.stage] = { ...t, when: `+${t.at - start} ms` };

  const copies = Object.values(users).map(u => u.messages[uid]).filter(Boolean);
  const sent = copies.find(m => m.encryptMs !== undefined);
  const opened = copies.find(m => m.cryptoMs !== undefined && !m.state);
  const from = (copies[0] || own[0] || {}).from;
  const to = (copies[0] || own[0] || {}).to;
  const raw = (sent && sent.sealed) || (copies[0] && copies[0].raw);
  return {
    from,
    to,
    stages,
    text: copies[0] && copies[0].text,
    sealed: raw && (raw.message || raw.encrypted_message),
    plain: Boolean(raw && raw.message),
    encrypted: sent && ms(sent.encryptMs),
    decrypted: opened && ms(opened.cryptoMs),
    bot: from === BOT || to === BOT,
  };
}
