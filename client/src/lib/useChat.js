import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import { notify, readMarks } from './prefs';
import { ChatSession, displayName } from './session';

const byTime = (a, b) => a.timestamp - b.timestamp;

function merge(existing = {}, incoming) {
  const next = { ...existing };
  for (const message of incoming) next[message.uid] = { ...next[message.uid], ...message };
  return next;
}

export function useChat(username, peer, { onSignedOut, onOpen }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('connecting');
  const [contacts, setContacts] = useState(null);
  const [conversations, setConversations] = useState({});
  const [unread, setUnread] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [keysReplaced, setKeysReplaced] = useState(false);
  const [connection, setConnection] = useState(0);
  const latest = useRef({});
  latest.current = { peer, onOpen };
  const marks = useMemo(() => (username ? readMarks(username) : null), [username]);

  const addMessages = useCallback((name, messages) => {
    setConversations(all => ({ ...all, [name]: merge(all[name], messages) }));
  }, []);

  const isOpen = name => name === latest.current.peer && !document.hidden;

  useEffect(() => {
    if (!username) return undefined;

    const loadContacts = async () => {
      const res = await api.get('/contacts');
      const people = await Promise.all(res.contacts.map(async ({ last_message: last, ...contact }) => {
        if (!last) return contact;
        const message = await next.open(last);
        const missed = message.from !== username && message.timestamp > marks.get(contact.username);
        if (missed && !isOpen(contact.username)) {
          setUnread(all => ({ ...all, [contact.username]: all[contact.username] || 1 }));
        }
        return { ...contact, last: message };
      }));
      setContacts(people);
    };

    const handlers = {
      status: setStatus,
      error: setError,
      'signed-out': onSignedOut,
      'keys-replaced': () => setKeysReplaced(true),
      ready() {
        setConnection(n => n + 1);
        loadContacts().catch(e => setError(e.message));
      },
      message(message) {
        const other = message.from === username ? message.to : message.from;
        addMessages(other, [message]);
        if (message.from === username) return;
        if (isOpen(other)) {
          marks.set(other, message.timestamp);
          return;
        }
        setUnread(all => ({ ...all, [other]: (all[other] || 0) + 1 }));
        notify(displayName(other), () => latest.current.onOpen(other));
      },
      presence(change) {
        if (change.username === username) return;
        setContacts(list => {
          if (!list) return list;
          if (!list.some(c => c.username === change.username)) return [...list, change];
          return list.map(c => (c.username === change.username ? { ...c, ...change } : c));
        });
      },
    };
    const next = new ChatSession({
      api,
      username,
      onEvent: (type, data) => handlers[type] && handlers[type](data),
    });
    setSession(next);
    next.start().catch(e => (e.status === 401 ? onSignedOut() : setError(e.message)));
    return () => next.stop();
  }, [username, marks, onSignedOut, addMessages]);

  useEffect(() => {
    if (!peer || !connection) return undefined;
    let stale = false;
    setLoading(true);
    session
      .history(peer)
      .then(messages => !stale && addMessages(peer, messages), e => !stale && setError(e.message))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [session, peer, connection, addMessages]);

  const messages = useMemo(
    () => Object.values(conversations[peer] || {}).sort(byTime),
    [conversations, peer]
  );

  useEffect(() => {
    const markRead = () => {
      if (!peer || document.hidden) return;
      setUnread(all => (all[peer] ? { ...all, [peer]: 0 } : all));
      if (messages.length) marks.set(peer, messages[messages.length - 1].timestamp);
    };
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [peer, messages, marks]);

  const people = useMemo(() => contacts && contacts.map(contact => {
    const loaded = Object.values(conversations[contact.username] || {});
    const last = [...loaded, contact.last].filter(Boolean).sort(byTime).pop();
    return { ...contact, last };
  }), [contacts, conversations]);

  const send = useCallback(
    async (to, payload) => {
      const { message, sent } = session.send(to, payload);
      addMessages(to, [{ ...message, state: 'sending' }]);
      try {
        const { timestamp } = await sent;
        addMessages(to, [{ uid: message.uid, state: 'sent', timestamp }]);
      } catch (e) {
        addMessages(to, [{ uid: message.uid, state: 'failed', reason: e.message }]);
      }
    },
    [session, addMessages]
  );

  const retry = useCallback(
    message => {
      setConversations(all => {
        const { [message.uid]: dropped, ...rest } = all[message.to];
        return { ...all, [message.to]: rest };
      });
      return send(message.to, message.file ? { file: message.file } : { text: message.text });
    },
    [send]
  );

  return {
    session, status, people, messages, unread, loading, error, keysReplaced, send, retry,
    clearError: () => setError(null),
    dismissKeysReplaced: () => setKeysReplaced(false),
    reloadHistory: () => {
      setConversations({});
      setConnection(n => n + 1);
    },
  };
}
