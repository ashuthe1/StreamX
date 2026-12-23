import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, HStack, IconButton, Input, Select, Text } from '@chakra-ui/react';
import { FaPaperPlane } from 'react-icons/fa';
import UserAvatar from '../components/UserAvatar';
import { BOT } from '../lib/session';

const LABEL = {
  online: server => `Connected to ${server}`,
  connecting: () => 'Connecting…',
  offline: () => 'Reconnecting…',
  disconnected: () => 'Disconnected',
};

export default function UserPanel({ username, user, selected, divider, onSelect, onSend, onToggle }) {
  const [text, setText] = useState('');
  const [target, setTarget] = useState('peer');
  const scroller = useRef(null);
  const online = user.status === 'online';
  const messages = Object.values(user.messages).sort((a, b) => a.timestamp - b.timestamp);

  useEffect(() => {
    scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages.length]);

  const submit = event => {
    event.preventDefault();
    if (!text.trim()) return;
    onSend({ text: text.trim(), to: target === 'bot' ? BOT : undefined });
    setText('');
  };

  return (
    <Flex direction="column" minH={0} minW={0} borderRight={divider ? '1px solid' : 0} borderColor="line">
      <HStack px={4} py={3} borderBottom="1px solid" borderColor="line">
        <UserAvatar name={username} online={online} size={9} />
        <Box flex={1} minW={0}>
          <Text fontWeight={600} fontSize="sm" noOfLines={1}>{username}</Text>
          <Text fontSize="xs" color="muted" noOfLines={1} role="status">{LABEL[user.status](user.server)}</Text>
        </Box>
        <Button size="xs" variant="quiet" onClick={onToggle} isDisabled={['connecting', 'offline'].includes(user.status)}>
          {online ? 'Go offline' : 'Go online'}
        </Button>
      </HStack>
      <Box ref={scroller} flex={1} overflowY="auto" sx={{ overflowAnchor: 'none' }} px={3} py={3}>
        {!messages.length && (
          <Text color="muted" fontSize="sm" p={2}>
            Send a message, then follow it through the servers on the right.
          </Text>
        )}
        {messages.map(m => {
          const mine = m.from === username;
          return (
            <Flex key={m.uid} justify={mine ? 'flex-end' : 'flex-start'} mb={1.5}>
              <Box as="button" onClick={() => onSelect(m.uid)} textAlign="left" maxW="90%" px={3} py={1.5} fontSize="sm"
                borderRadius="xl" bg={mine ? 'brand.700' : 'raised'} overflowWrap="anywhere" whiteSpace="pre-wrap"
                outline={m.uid === selected ? '2px solid' : undefined} outlineColor="accent" outlineOffset="1px">
                {m.from === BOT && <Text fontSize="xs" color="accent">ChatBot</Text>}
                {m.locked ? 'Could not decrypt' : m.text}
                {m.state === 'failed' && <Text fontSize="xs" color="red.300">Not sent. {m.reason}.</Text>}
              </Box>
            </Flex>
          );
        })}
      </Box>
      <Box as="form" onSubmit={submit} p={3} borderTop="1px solid" borderColor="line">
        <Select size="xs" mb={2} variant="unstyled" color="muted" value={target} aria-label="Recipient"
          onChange={e => setTarget(e.target.value)}>
          <option value="peer">To the other user</option>
          <option value="bot">To ChatBot</option>
        </Select>
        <HStack>
          <Input size="sm" h={9} value={text} onChange={e => setText(e.target.value)} placeholder="Message"
            aria-label={`Message as ${username}`} isDisabled={!online} />
          <IconButton type="submit" size="sm" h={9} variant="primary" aria-label="Send" icon={<FaPaperPlane />}
            isDisabled={!online || !text.trim()} />
        </HStack>
      </Box>
    </Flex>
  );
}
