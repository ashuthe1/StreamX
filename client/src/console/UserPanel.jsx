import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, HStack, IconButton, Input, Text } from '@chakra-ui/react';
import { FaArrowUp } from 'react-icons/fa';
import UserAvatar from '../components/UserAvatar';
import { BOT } from '../lib/session';

const LABEL = {
  online: server => `Connected to ${server}`,
  connecting: () => 'Connecting…',
  offline: () => 'Reconnecting…',
  disconnected: () => 'Offline',
};

export default function UserPanel({ username, user, selected, onSelect, onSend, onToggle }) {
  const [text, setText] = useState('');
  const [toBot, setToBot] = useState(false);
  const scroller = useRef(null);
  const online = user.status === 'online';
  const messages = Object.values(user.messages).sort((a, b) => a.timestamp - b.timestamp);
  const name = username.split('-')[0];
  const other = name === 'alice' ? 'Bob' : 'Alice';

  useEffect(() => {
    scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages.length]);

  const submit = event => {
    event.preventDefault();
    if (!text.trim()) return;
    onSend({ text: text.trim(), to: toBot ? BOT : undefined });
    setText('');
  };

  return (
    <Flex as="section" aria-label={username} direction="column" h="full" bg="surface">
      <HStack px={4} py={3} borderBottom="1px solid" borderColor="line">
        <Box display={{ base: 'none', sm: 'block' }}><UserAvatar name={username} online={online} size={9} /></Box>
        <Box flex={1} minW={0}>
          <Text fontWeight={700} fontSize="sm" textTransform="capitalize">{name}</Text>
          <Text fontSize="xs" color={online ? 'muted' : 'warn'} noOfLines={1} role="status">{LABEL[user.status](user.server)}</Text>
        </Box>
        <Button size="xs" variant="quiet" onClick={onToggle} isDisabled={['connecting', 'offline'].includes(user.status)}>
          {online ? 'Go offline' : 'Go online'}
        </Button>
      </HStack>
      <Box ref={scroller} flex={1} overflowY="auto" sx={{ overflowAnchor: 'none' }} px={3} py={3} bg="canvas">
        {messages.map(m => {
          const mine = m.from === username;
          const isBot = m.from === BOT || m.to === BOT;
          return (
            <Flex key={m.uid} justify={mine ? 'flex-end' : 'flex-start'} mb={1.5}>
              <Box as="button" onClick={() => onSelect(m.uid)} textAlign="left" maxW="90%" px={3} py={1.5} fontSize="sm" borderRadius="xl"
                bg={mine ? 'bubble' : 'surface'} color={mine ? 'white' : 'strong'} border="1px solid"
                borderColor={mine ? 'transparent' : 'line'} overflowWrap="anywhere" whiteSpace="pre-wrap"
                outline={m.uid === selected ? '2px solid' : undefined} outlineColor="accent" outlineOffset="2px">
                {isBot && <Text fontSize="xs" opacity={0.75}>{mine ? 'To ChatBot' : 'ChatBot'}</Text>}
                {m.locked ? 'Could not decrypt' : m.text}
                {m.state === 'failed' && <Text fontSize="xs">Not sent. {m.reason}.</Text>}
              </Box>
            </Flex>
          );
        })}
      </Box>
      <Box as="form" onSubmit={submit} p={3} borderTop="1px solid" borderColor="line">
        <HStack spacing={1} mb={2} role="group" aria-label="Send to">
          <Text fontSize="xs" color="muted" mr={1}>To</Text>
          {[[other, false], ['ChatBot', true]].map(([label, bot]) => (
            <Button key={label} size="xs" borderRadius="full" variant="icon" aria-pressed={toBot === bot}
              {...(toBot === bot && { bg: 'tint', color: 'accent' })} onClick={() => setToBot(bot)}>
              {label}
            </Button>
          ))}
        </HStack>
        <HStack>
          <Input size="sm" h={9} value={text} onChange={e => setText(e.target.value)} isDisabled={!online}
            placeholder={`Write as ${name[0].toUpperCase()}${name.slice(1)}`} aria-label={`Message as ${name}`} />
          <IconButton type="submit" size="sm" h={9} w={9} variant="primary" aria-label="Send" icon={<FaArrowUp />}
            isDisabled={!online || !text.trim()} />
        </HStack>
      </Box>
    </Flex>
  );
}
