import React, { useRef, useState } from 'react';
import {
  Box, Center, Flex, Heading, HStack, IconButton, Input, InputGroup, InputLeftElement, InputRightElement, Skeleton,
  SkeletonCircle, Stack, Text, Tooltip,
} from '@chakra-ui/react';
import { CloseIcon, EditIcon, SearchIcon } from '@chakra-ui/icons';
import UserAvatar from './UserAvatar';
import { ago, shortWhen } from '../lib/format';
import { BOT, displayName } from '../lib/session';

function preview({ last }, username) {
  if (last.locked) return 'Locked message';
  const text = last.file ? last.file.name : last.text;
  return last.from === username ? `You: ${text}` : text;
}

function Row({ person, username, unread, selected, onClick }) {
  const { last } = person;
  const subtitle = last
    ? preview(person, username)
    : person.username === BOT ? 'AI assistant' : person.online ? 'Online' : ago(person.last_activity);
  return (
    <HStack
      as="button"
      onClick={onClick}
      aria-current={selected || undefined}
      w="full"
      px={3}
      py={2.5}
      spacing={3}
      textAlign="left"
      borderRadius="xl"
      bg={selected ? 'hover' : 'transparent'}
      _hover={{ bg: selected ? 'hover' : 'raised' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent', outlineOffset: '-2px' }}
    >
      <UserAvatar name={person.username} online={person.online} size={12} />
      <Box flex={1} minW={0}>
        <Flex justify="space-between" align="baseline" gap={2}>
          <Text fontWeight={600} noOfLines={1}>{displayName(person.username)}</Text>
          {last && <Text fontSize="xs" color={unread ? 'accent' : 'muted'} flexShrink={0}>{shortWhen(last.timestamp)}</Text>}
        </Flex>
        <Flex justify="space-between" align="center" gap={2}>
          <Text fontSize="sm" color={unread ? 'strong' : 'muted'} fontWeight={unread ? 600 : 400} noOfLines={1}
            wordBreak="break-all">
            {subtitle}
          </Text>
          {unread > 0 && (
            <Center minW={5} h={5} px={1.5} borderRadius="full" bg="accent" color="onAccent" fontSize="xs"
              fontWeight={700} flexShrink={0} aria-label={`${unread} unread`}>
              {unread}
            </Center>
          )}
        </Flex>
      </Box>
    </HStack>
  );
}

function Group({ title, people, ...props }) {
  if (!people.length) return null;
  return (
    <Box mb={4}>
      {title && <Text px={3} mb={1.5} fontSize="sm" color="muted" fontWeight={600}>{title}</Text>}
      {people.map(person => (
        <Row key={person.username} person={person} username={props.username} unread={props.unread[person.username]}
          selected={person.username === props.peer} onClick={() => props.onSelect(person.username)} />
      ))}
    </Box>
  );
}

export default function Sidebar({ username, status, people, unread, peer, onSelect }) {
  const [query, setQuery] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const input = useRef(null);
  const needle = query.trim().toLowerCase();
  const all = people || [];
  const matches = all.filter(p => displayName(p.username).toLowerCase().includes(needle));
  const chats = matches
    .filter(p => p.last || p.username === BOT || p.username === peer)
    .sort((a, b) => (b.last ? b.last.timestamp : 0) - (a.last ? a.last.timestamp : 0));
  const others = matches
    .filter(p => !chats.includes(p))
    .sort((a, b) => Number(b.online) - Number(a.online) || (b.last_activity || 0) - (a.last_activity || 0));
  const showOthers = browsing || needle || chats.every(p => p.username === BOT);

  const close = () => {
    setQuery('');
    setBrowsing(false);
  };
  const select = name => {
    close();
    onSelect(name);
  };
  const shared = { username, unread, peer, onSelect: select };

  return (
    <Flex
      as="aside"
      direction="column"
      w={{ base: 'full', md: '300px', lg: '340px' }}
      flexShrink={0}
      display={{ base: peer ? 'none' : 'flex', md: 'flex' }}
      bg="surface"
      borderRight={{ md: '1px solid' }}
      borderColor={{ md: 'line' }}
    >
      <HStack px={5} pt={5} pb={4} justify="space-between">
        <Box>
          <Heading as="h1" size="md">Chats</Heading>
          {status !== 'online' && (
            <Text fontSize="sm" color="warn" role="status">{status === 'offline' ? 'Reconnecting…' : 'Connecting…'}</Text>
          )}
        </Box>
        <Tooltip label="New chat">
          <IconButton aria-label="New chat" icon={<EditIcon boxSize={5} />} variant="icon" onClick={() => {
            setBrowsing(true);
            input.current.focus();
          }} />
        </Tooltip>
      </HStack>
      <Box px={4} pb={3}>
        <InputGroup>
          <InputLeftElement pointerEvents="none"><SearchIcon color="muted" boxSize={3.5} /></InputLeftElement>
          <Input ref={input} placeholder="Find people" aria-label="Find people" value={query}
            onChange={e => setQuery(e.target.value)} onKeyDown={e => {
              if (e.key === 'Escape') {
                close();
                e.target.blur();
              }
            }} />
          {(query || browsing) && (
            <InputRightElement>
              <IconButton size="sm" variant="icon" aria-label="Close search" icon={<CloseIcon boxSize={2.5} />} onClick={close} />
            </InputRightElement>
          )}
        </InputGroup>
      </Box>
      <Box flex={1} overflowY="auto" px={2} pb={3}>
        {!people && (
          <Stack px={3} spacing={5} pt={2} aria-label="Loading chats">
            {[0, 1, 2, 3].map(i => (
              <HStack key={i} spacing={3}>
                <SkeletonCircle size={12} startColor="raised" endColor="hover" />
                <Stack flex={1}>
                  <Skeleton h={3} w="45%" startColor="raised" endColor="hover" />
                  <Skeleton h={3} w="80%" startColor="raised" endColor="hover" />
                </Stack>
              </HStack>
            ))}
          </Stack>
        )}
        <Group people={chats} title={showOthers && others.length ? 'Your chats' : ''} {...shared} />
        {showOthers && <Group people={others} title="Start a new chat" {...shared} />}
        {needle && !matches.length && <Text color="muted" fontSize="sm" px={3}>No one matches “{query}”.</Text>}
      </Box>
    </Flex>
  );
}
