import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import { ChatSession } from './session';

const byTime = (a, b) => a.timestamp - b.timestamp;

function merge(existing = {}, incoming) {
  const next = { ...existing };
  for (const message of incoming) next[message.uid] = { ...next[message.uid], ...message };
  return next;
}

export function useChat(username, peer, onSignedOut) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('connecting');
  const [contacts, setContacts] = useState([]);
  const [activities, setActivities] = useState([]);
  const [conversations, setConversations] = useState({});
  const [unread, setUnread] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [keysReplaced, setKeysReplaced] = useState(false);
  const [connection, setConnection] = useState(0);
  const peerRef = useRef(peer);
  peerRef.current = peer;

  const addMessages = useCallback((name, messages) => {
    setConversations(all => ({ ...all, [name]: merge(all[name], messages) }));
  }, []);

  const loadContacts = useCallback(() => {
    api.get('/contacts').then(res => setContacts(res.contacts), e => setError(e.message));
  }, []);

  useEffect(() => {
    if (!username) return undefined;
    const handlers = {
      status: setStatus,
      error: setError,
      'signed-out': onSignedOut,
      'keys-replaced': () => setKeysReplaced(true),
      ready() {
        setConnection(n => n + 1);
        loadContacts();
        api.get('/activities').then(res => setActivities(res.activities), () => {});
      },
      message(message) {
        const other = message.from === username ? message.to : message.from;
        addMessages(other, [message]);
        if (message.from !== username && (other !== peerRef.current || document.hidden)) {
          setUnread(all => ({ ...all, [other]: (all[other] || 0) + 1 }));
        }
      },
      activity: activity => setActivities(list => [activity, ...list].slice(0, 50)),
      presence(change) {
        if (change.username === username) return;
        setContacts(list => {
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
  }, [username, onSignedOut, addMessages, loadContacts]);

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

  useEffect(() => {
    const markRead = () => peer && !document.hidden && setUnread(all => ({ ...all, [peer]: 0 }));
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [peer]);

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

  const messages = useMemo(
    () => Object.values(conversations[peer] || {}).sort(byTime),
    [conversations, peer]
  );

  return {
    session, status, contacts, activities, messages, unread, loading, error, keysReplaced,
    send, retry,
    clearError: () => setError(null),
    dismissKeysReplaced: () => setKeysReplaced(false),
    reloadHistory: () => {
      setConversations({});
      setConnection(n => n + 1);
    },
  };
}
