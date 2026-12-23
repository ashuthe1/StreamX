import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Alert, AlertIcon, Box, Center, Flex, Grid, Heading, HStack, Spinner, Tab, TabList, TabPanel,
  TabPanels, Tabs, Text,
} from '@chakra-ui/react';
import Brand from '../components/Brand';
import { createApi } from '../lib/api';
import Burst from './Burst';
import Checks from './Checks';
import EventLog from './EventLog';
import Pipeline from './Pipeline';
import UserPanel from './UserPanel';
import { createTestUser } from './testUser';

const MAX_TRACES = 1000;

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

const IDS = ['alice', 'bob'];
const initial = {
  traces: [],
  users: Object.fromEntries(IDS.map(id => [id, { status: 'connecting', messages: {} }])),
};

function ServerPills({ servers }) {
  return (
    <HStack spacing={4} fontSize="sm">
      {Object.entries(servers).map(([name, ok]) => (
        <HStack key={name} spacing={2}>
          <Box boxSize={2} borderRadius="full" bg={ok ? 'accent' : 'red.400'} />
          <Text>{name}</Text>
          <Text color="muted">{ok ? 'healthy' : 'not answering'}</Text>
        </HStack>
      ))}
    </HStack>
  );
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

export default function Console() {
  const [state, dispatch] = useReducer(reducer, initial);
  const [people, setPeople] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const { servers, traceEnabled } = useServers();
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
  }, []);

  const send = useCallback(async (id, payload, { select = true } = {}) => {
    const to = people[IDS.find(other => other !== id)].username;
    const { message, sent } = people[id].session.send(payload.to || to, { text: payload.text });
    dispatch({ type: 'message', id, message: { ...message, state: 'sending' } });
    if (select) setSelected(message.uid);
    try {
      const { raw, cryptoMs } = await sent;
      dispatch({ type: 'message', id, message: { uid: message.uid, state: 'sent', sealed: raw, encryptMs: cryptoMs } });
    } catch (e) {
      dispatch({ type: 'message', id, message: { uid: message.uid, state: 'failed', reason: e.message } });
    }
    return message.uid;
  }, [people]);

  const toggle = async id => {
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
    const other = people[IDS.find(x => x !== id)].username;
    const missed = await session.history(other).catch(() => []);
    missed.forEach(message => dispatch({ type: 'message', id, message }));
  };

  if (error) {
    return (
      <Center h="100dvh" px={6}>
        <Alert status="error" maxW="lg" borderRadius="lg"><AlertIcon />{error}</Alert>
      </Center>
    );
  }
  if (!people) {
    return (
      <Center h="100dvh" flexDirection="column" gap={4}>
        <Spinner color="accent" />
        <Text color="muted">Creating two test users…</Text>
      </Center>
    );
  }

  return (
    <Flex direction="column" h={{ base: 'auto', lg: '100dvh' }} minH="100dvh">
      <Flex as="header" px={6} py={4} gap={6} align="center" wrap="wrap" borderBottom="1px solid" borderColor="line">
        <Brand />
        <Heading as="h1" fontSize="md" color="muted" fontWeight={600} letterSpacing={0} flex={1}>Live console</Heading>
        <ServerPills servers={servers} />
      </Flex>
      {traceEnabled === false && (
        <Alert status="warning" fontSize="sm">
          <AlertIcon />Tracing is off, so the pipeline and event log stay empty. Set TRACE_ENABLED=true and restart the servers.
        </Alert>
      )}
      <Grid flex={1} minH={0} templateColumns={{ base: '1fr', lg: 'minmax(420px, 5fr) minmax(0, 6fr)' }}>
        <Flex direction="column" minH={0} borderRight="1px solid" borderColor="line">
          <Grid flex={1} minH={{ base: '420px', lg: 0 }} templateColumns="1fr 1fr">
            {IDS.map((id, i) => (
              <UserPanel
                key={id}
                username={people[id].username}
                user={state.users[id]}
                selected={selected}
                divider={i === 0}
                onSelect={setSelected}
                onSend={payload => send(id, payload)}
                onToggle={() => toggle(id)}
              />
            ))}
          </Grid>
        </Flex>
        <Tabs variant="unstyled" display="flex" flexDirection="column" minH={0} minW={0}>
          <TabList px={6} gap={6} borderBottom="1px solid" borderColor="line">
            {['Message path', 'Checks', 'Burst'].map(label => (
              <Tab key={label} px={0} py={3} fontSize="sm" fontWeight={600} color="muted" mb="-1px"
                borderBottom="2px solid transparent" _selected={{ color: 'strong', borderColor: 'accent' }}>
                {label}
              </Tab>
            ))}
          </TabList>
          <TabPanels flex={1} minH={0} display="flex" flexDirection="column">
            <TabPanel p={0} flex={1} minH={0} display="flex" flexDirection="column" sx={{ '&[hidden]': { display: 'none' } }}>
              <Pipeline uid={selected} traces={state.traces} users={state.users} />
              <EventLog traces={state.traces} selected={selected} onSelect={setSelected}
                onClear={() => dispatch({ type: 'clear' })} />
            </TabPanel>
            <TabPanel px={6} py={5} overflowY="auto"><Checks /></TabPanel>
            <TabPanel px={6} py={5} overflowY="auto">
              <Burst
                ready={IDS.every(id => state.users[id].status === 'online')}
                send={text => send('alice', { text }, { select: false })}
                listen={listener => {
                  const wrapped = (id, message) => id === 'bob' && listener(message);
                  listeners.current.add(wrapped);
                  return () => listeners.current.delete(wrapped);
                }}
              />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Grid>
    </Flex>
  );
}
