export const time = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function day(ms) {
  const date = new Date(ms);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
}

export function ago(seconds) {
  if (!seconds) return 'Offline';
  const minutes = Math.floor((Date.now() / 1000 - seconds) / 60);
  if (minutes < 1) return 'Seen just now';
  if (minutes < 60) return `Seen ${minutes} min ago`;
  if (minutes < 60 * 24) return `Seen ${Math.floor(minutes / 60)} h ago`;
  return `Seen ${new Date(seconds * 1000).toLocaleDateString()}`;
}

export function size(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function shortWhen(ms) {
  const label = day(ms);
  if (label === 'Today') return time(ms);
  if (label === 'Yesterday') return label;
  return new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short' });
}
