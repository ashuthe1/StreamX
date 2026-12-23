import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Alert, AlertIcon, Box, Button, Center, Flex, Grid, HStack, Spinner, Stack, Tab, TabList, TabPanel, TabPanels, Tabs, Text,
} from '@chakra-ui/react';
import Brand from '../components/Brand';
import { createApi } from '../lib/api';
import Burst from './Burst';
import Checks from './Checks';
import EventLog from './EventLog';
import KyberBench from './KyberBench';
import MessageDetail from './MessageDetail';
import Stats from './Stats';
import SystemMap from './SystemMap';
import UserPanel from './UserPanel';
import { IDS, otherOf, playDemo } from './demo';
import { describe } from './route';
import { createTestUser } from './testUser';

const MAX_TRACES = 1000;

const initial = {
  traces: [],
  users: Object.fromEntries(IDS.map(id => [id, { status: 'connecting', messages: {} }])),
};

function reducer(state, action) {
  switch (action.type) {
    case 'trace':
      return { ...state, traces: [...state.traces, action.trace].slice(-MAX_TRACES) };
    case 'clear':
      return { ...state, traces: [] };
    case 'user':
      return { ...state, users: { ...state.users, [action.id]: { ...state.users[action.id], ...action.change } } };
    case 'message': {
      const user = state.users[action.id];
      const previous = user.messages[action.message.uid];
      const messages = { ...user.messages, [action.message.uid]: { ...previous, ...action.message } };
      return { ...state, users: { ...state.users, [action.id]: { ...user, messages } } };
    }
    default:
      return state;
  }
}

// The load balancer picks a server per request, so a few requests per round
// are enough to see them all.
function useServers() {
  const [servers, setServers] = useState({});
  const [traceEnabled, setTraceEnabled] = useState(null);
  useEffect(() => {
    const api = createApi(null);
    const seen = {};
    let stopped = false;
    const poll = async () => {
      const results = await Promise.all([0, 1, 2, 3].map(() => api.get('/health').catch(() => null)));
      if (stopped) return;
      const now = Date.now();
      for (const health of results.filter(Boolean)) {
        seen[health.server_region] = now;
        setTraceEnabled(health.trace_enabled);
      }
      setServers(Object.fromEntries(Object.entries(seen).sort().map(([name, at]) => [name, now - at < 12000])));
    };
    poll();
    const timer = setInterval(poll, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);
  return { servers, traceEnabled };
}

function Servers({ servers }) {
  return (
    <HStack spacing={2} fontSize="sm">
      {Object.entries(servers).map(([name, ok]) => (
        <HStack key={name} spacing={2} px={3} py={1.5} borderRadius="full" bg="raised">
          <Box boxSize={2} borderRadius="full" bg={ok ? 'accent' : 'danger'} />
          <Text fontWeight={600}>{name}</Text>
          <Text color="muted">{ok ? 'up' : 'down'}</Text>
        </HStack>
      ))}
    </HStack>
  );
}

export default function Console() {
  const [state, dispatch] = useReducer(reducer, initial);
  const [people, setPeople] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const { servers, traceEnabled } = useServers();
  const [demo, setDemo] = useState(null);
  const listeners = useRef(new Set());

  useEffect(() => {
    let stopped = false;
    const sessions = [];
    (async () => {
      const created = {};
      for (const id of IDS) {
        const user = await createTestUser(id, (type, data) => {
          if (type === 'status') dispatch({ type: 'user', id, change: { status: data } });
          if (type === 'ready') dispatch({ type: 'user', id, change: { server: data.server } });
          if (type === 'trace' && id === IDS[0]) dispatch({ type: 'trace', trace: data });
          if (type === 'message') {
            dispatch({ type: 'message', id, message: data });
            listeners.current.forEach(listen => listen(id, data));
          }
        });
        if (stopped) return;
        sessions.push(user.session);
        if (id === IDS[0]) user.session.watch();
        await user.session.start();
        created[id] = user;
      }
      if (!stopped) setPeople(created);
    })().catch(e => !stopped && setError(e.message));
    return () => {
      stopped = true;
      sessions.forEach(session => session.stop());
    };
  }, [attempt]);

  const send = useCallback(async (id, payload, { select = true } = {}) => {
    const to = payload.to || people[otherOf(id)].username;
    const { message, sent } = people[id].session.send(to, { text: payload.text });
    dispatch({ type: 'message', id, message: { ...message, state: 'sending' } });
    if (select) setSelected(message.uid);
    try {
      const { raw, cryptoMs } = await sent;
      dispatch({ type: 'message', id, message: { uid: message.uid, state: 'sent', sealed: raw, encryptMs: cryptoMs } });
    } catch (e) {
      dispatch({ type: 'message', id, message: { uid: message.uid, state: 'failed', reason: e.message } });
    }
  }, [people]);

  const startDemo = useCallback(() => {
    const controller = new AbortController();
    setDemo(controller);
    playDemo(send, controller.signal).finally(() => setDemo(current => (current === controller ? null : current)));
    return controller;
  }, [send]);

  const stopDemo = () => {
    if (demo) demo.abort();
    setDemo(null);
  };

  useEffect(() => {
    if (!people) return undefined;
    const controller = startDemo();
    return () => controller.abort();
  }, [people, startDemo]);

  // Picking or writing something yourself takes over from the demo.
  const select = uid => {
    stopDemo();
    setSelected(uid);
  };

  const toggle = async id => {
    stopDemo();
    const { session } = people[id];
    if (state.users[id].status === 'online') {
      session.stopped = true;
      session.socket.close();
      dispatch({ type: 'user', id, change: { status: 'disconnected' } });
      return;
    }
    session.stopped = false;
    session.attempts = 0;
    dispatch({ type: 'user', id, change: { status: 'connecting' } });
    await session.connect();
    const other = people[otherOf(id)].username;
    const missed = await session.history(other).catch(() => []);
    missed.forEach(message => dispatch({ type: 'message', id, message }));
  };

  const route = useMemo(
    () => (selected ? describe(selected, state.traces, state.users) : null),
    [selected, state.traces, state.users]
  );

  if (!people) {
    return (
      <Center h="100dvh" px={6}>
        {error ? (
          <Stack align="center" spacing={4} textAlign="center">
            <Text>{error}</Text>
            <Button variant="quiet" onClick={() => {
              setError('');
              setAttempt(attempt + 1);
            }}>
              Try again
            </Button>
          </Stack>
        ) : (
          <Stack align="center" spacing={4}>
            <Spinner color="accent" />
            <Text color="muted">Connecting Ashutosh and Misa…</Text>
          </Stack>
        )}
      </Center>
    );
  }

  const panel = id => (
    <UserPanel username={people[id].username} user={state.users[id]} selected={selected} onSelect={select}
      onSend={payload => {
        stopDemo();
        send(id, payload);
      }} onToggle={() => toggle(id)} />
  );

  return (
    <Flex direction="column" h={{ base: 'auto', lg: '100dvh' }} minH="100dvh">
      <Flex as="header" px={5} py={3} gap={4} align="center" wrap="wrap" bg="surface" borderBottom="1px solid" borderColor="line">
        <Brand />
        <Text as="h1" fontFamily="heading" color="muted" fontWeight={600} flex={1}>Live console</Text>
        <Button size="sm" variant={demo ? 'quiet' : 'primary'} onClick={demo ? stopDemo : startDemo}
          isDisabled={!demo && IDS.some(id => state.users[id].status !== 'online')}>
          {demo ? 'Stop demo' : 'Play demo chat'}
        </Button>
        <Servers servers={servers} />
      </Flex>
      {traceEnabled === false && (
        <Alert status="warning" fontSize="sm">
          <AlertIcon />Tracing is off, so the map and event log stay empty. Set TRACE_ENABLED=true and restart the servers.
        </Alert>
      )}
      <Grid flex={1} minH={0} templateColumns={{ base: '1fr 1fr', lg: '280px minmax(0, 1fr) 280px', xl: '320px minmax(0, 1fr) 320px' }}
        templateRows={{ lg: 'minmax(0, 1fr)' }} templateAreas={{ base: '"main main" "left right"', lg: '"left main right"' }}>
        <Box gridArea="left" minH={0} minW={0} h={{ base: '460px', lg: 'auto' }} borderRight="1px solid" borderColor="line">{panel(IDS[0])}</Box>
        <Box gridArea="right" minH={0} minW={0} h={{ base: '460px', lg: 'auto' }} borderLeft={{ lg: '1px solid' }}
          borderColor={{ lg: 'line' }}>{panel(IDS[1])}</Box>
        <Flex gridArea="main" direction="column" minH={0} minW={0} overflowY={{ lg: 'auto' }}>
          <Stats traces={state.traces} users={state.users} />
          <Box px={{ base: 2, xl: 6 }} pt={5} flexShrink={0}>
            <SystemMap uid={selected} route={route} users={state.users} people={people} />
          </Box>
          <Box px={5} pt={3} pb={5} flexShrink={0}><MessageDetail route={route} /></Box>
          <Tabs variant="unstyled" display="flex" flexDirection="column" flex={1} minH="300px" h={{ base: '380px', lg: 'auto' }} bg="surface"
            borderTop="1px solid" borderColor="line">
            <TabList px={5} gap={6} borderBottom="1px solid" borderColor="line">
              {['Events', 'Checks', 'Burst', 'Kyber'].map(label => (
                <Tab key={label} px={0} py={3} fontSize="sm" fontWeight={600} color="muted" mb="-1px" borderBottom="2px solid transparent"
                  _selected={{ color: 'strong', borderColor: 'accent' }}>
                  {label}
                </Tab>
              ))}
            </TabList>
            <TabPanels flex={1} minH={0} display="flex" flexDirection="column">
              <TabPanel p={0} flex={1} minH={0} display="flex" flexDirection="column" sx={{ '&[hidden]': { display: 'none' } }}>
                <EventLog traces={state.traces} selected={selected} onSelect={select} onClear={() => dispatch({ type: 'clear' })} />
              </TabPanel>
              <TabPanel px={5} py={4} overflowY="auto"><Checks /></TabPanel>
              <TabPanel px={5} py={4} overflowY="auto">
                <Burst
                  ready={IDS.every(id => state.users[id].status === 'online')}
                  send={text => send(IDS[0], { text }, { select: false })}
                  listen={listener => {
                    const wrapped = (id, message) => id === IDS[1] && listener(message);
                    listeners.current.add(wrapped);
                    return () => listeners.current.delete(wrapped);
                  }}
                />
              </TabPanel>
              <TabPanel px={5} py={4} overflowY="auto"><KyberBench /></TabPanel>
            </TabPanels>
          </Tabs>
        </Flex>
      </Grid>
    </Flex>
  );
}
