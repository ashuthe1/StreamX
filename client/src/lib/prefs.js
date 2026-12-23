import { useCallback, useState } from 'react';

const PREFS = 'streamx:prefs';
const SIGNED_IN = 'streamx:signed-in';

const DEFAULTS = { notifications: false, sound: true, enterSends: true };

export const readPrefs = () => ({ ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS) || '{}') });

export function usePrefs() {
  const [prefs, setPrefs] = useState(readPrefs);
  const update = useCallback(change => {
    const next = { ...readPrefs(), ...change };
    localStorage.setItem(PREFS, JSON.stringify(next));
    setPrefs(next);
  }, []);
  return [prefs, update];
}

// Only a hint for which buttons the homepage shows. The cookie is what counts.
export const signedIn = {
  get: () => Boolean(localStorage.getItem(SIGNED_IN)),
  set: username => localStorage.setItem(SIGNED_IN, username),
  clear: () => localStorage.removeItem(SIGNED_IN),
};

export function notify(from, onClick) {
  const prefs = readPrefs();
  if (prefs.sound) beep();
  if (prefs.notifications && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    const notification = new Notification(`New message from ${from}`, { icon: '/logo192.png', tag: from });
    notification.onclick = () => {
      window.focus();
      onClick();
      notification.close();
    };
  }
}

let audio;

function beep() {
  audio = audio || new AudioContext();
  if (audio.state === 'suspended') return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(660, audio.currentTime);
  tone.frequency.setValueAtTime(880, audio.currentTime + 0.07);
  volume.gain.setValueAtTime(0.06, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.22);
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.22);
}

// Remembers how far each conversation was read. Conversations without an entry
// count as read up to when this browser first saw the account.
export function readMarks(username) {
  const key = `streamx:read:${username}`;
  const marks = JSON.parse(localStorage.getItem(key) || 'null') || { peers: {}, since: Date.now() };
  localStorage.setItem(key, JSON.stringify(marks));
  return {
    get: peer => marks.peers[peer] || marks.since,
    set(peer, timestamp) {
      if (timestamp <= (marks.peers[peer] || 0)) return;
      marks.peers[peer] = timestamp;
      localStorage.setItem(key, JSON.stringify(marks));
    },
  };
}
