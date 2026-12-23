import React, { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Box, Button, Center, Flex, HStack, Heading, IconButton, Image, Input, Spinner, Stack, Text, Wrap, useToast,
} from '@chakra-ui/react';
import { ArrowBackIcon, ArrowDownIcon, CloseIcon, SearchIcon } from '@chakra-ui/icons';
import { FaLock } from 'react-icons/fa';
import Composer from './Composer';
import MessageBubble from './MessageBubble';
import UserAvatar from './UserAvatar';
import { ago, day } from '../lib/format';
import { downloadBlob } from '../lib/keys';
import { BOT, BOT_NAME, displayName } from '../lib/session';

const PROMPTS = ["What's the weather in Tokyo?", 'Top news in the US', 'Explain Kafka in one sentence'];

function Welcome({ onSelect }) {
  return (
    <Center flex={1} display={{ base: 'none', md: 'flex' }} px={6}>
      <Stack align="center" textAlign="center" spacing={4} maxW="38ch">
        <Image src="/logo.svg" alt="" boxSize={16} />
        <Heading size="md">Your messages are ready when you are</Heading>
        <Text color="muted" lineHeight={1.6}>Pick a chat on the left, find someone new, or try the assistant.</Text>
        <Button variant="quiet" onClick={() => onSelect(BOT)}>Ask {BOT_NAME} something</Button>
      </Stack>
    </Center>
  );
}

function Intro({ peer }) {
  const isBot = peer === BOT;
  return (
    <Stack align="center" textAlign="center" spacing={3} pt={6} pb={4}>
      <UserAvatar name={peer} size={16} />
      <Heading as="h2" size="md">{displayName(peer)}</Heading>
      <HStack color="muted" fontSize="sm">
        {!isBot && <FaLock size={11} />}
        <Text>
          {isBot
            ? `${BOT_NAME} reads what you write, so this chat isn't end-to-end encrypted.`
            : `End-to-end encrypted. Only you and ${peer} can read this chat.`}
        </Text>
      </HStack>
    </Stack>
  );
}

function Typing() {
  return (
    <HStack mt={4} bg="surface" w="fit-content" px={4} py={3.5} borderRadius="2xl" borderBottomLeftRadius="md" spacing={1.5}
      role="status" aria-label={`${BOT_NAME} is typing`}>
      {[0, 1, 2].map(i => (
        <Box key={i} boxSize={1.5} borderRadius="full" bg="muted" sx={{
          animation: `typing 1.2s ${i * 0.15}s infinite ease-in-out`,
          '@keyframes typing': { '0%, 60%, 100%': { opacity: 0.35 }, '30%': { opacity: 1 } },
        }} />
      ))}
    </HStack>
  );
}

export default function Conversation({ chat, username, peer, contact, onSelect, onBack }) {
  const toast = useToast({ position: 'top', duration: 5000, isClosable: true });
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [away, setAway] = useState(false);
  const scroller = useRef(null);
  const content = useRef(null);
  const pinned = useRef(true);
  const { messages, session, send, retry, loading } = chat;

  const toBottom = () => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  };
  useLayoutEffect(() => {
    if (pinned.current) toBottom();
  }, [messages]);
  // Images change the height after they decrypt.
  useEffect(() => {
    if (!content.current) return undefined;
    const observer = new ResizeObserver(() => pinned.current && toBottom());
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  if (!peer) return <Welcome onSelect={onSelect} />;

  const isBot = peer === BOT;
  const online = chat.status === 'online';
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? messages.filter(m => `${m.text || ''} ${m.file ? m.file.name : ''}`.toLowerCase().includes(needle))
    : messages;
  const newest = messages[messages.length - 1];
  const waiting = isBot && newest && newest.from === username && newest.state === 'sent';
  const suggest = isBot && !loading && !messages.some(m => m.from === username);

  const sendText = text => {
    pinned.current = true;
    send(peer, { text });
  };

  const sendFiles = async files => {
    setUploading(true);
    for (const file of files) {
      try {
        const uploaded = await session.uploadFile(file);
        pinned.current = true;
        await send(peer, { file: uploaded });
      } catch (e) {
        toast({ status: 'error', title: `Couldn't send ${file.name}`, description: e.message });
      }
    }
    setUploading(false);
  };

  const download = async file => {
    try {
      downloadBlob(await session.downloadFile(file), file.name);
    } catch {
      toast({ status: 'error', description: `Couldn't download ${file.name}. Try again.` });
    }
  };

  const toggleSearch = () => {
    setSearching(!searching);
    setQuery('');
  };

  const canDrop = !isBot && online;

  return (
    <Flex
      as="main"
      direction="column"
      flex={1}
      minW={0}
      position="relative"
      onDragOver={e => {
        if (!canDrop || !e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={e => !e.currentTarget.contains(e.relatedTarget) && setDragging(false)}
      onDrop={e => {
        if (!canDrop || !e.dataTransfer.files.length) return;
        e.preventDefault();
        setDragging(false);
        sendFiles([...e.dataTransfer.files]);
      }}
    >
      <HStack px={{ base: 3, md: 6 }} h="72px" flexShrink={0} borderBottom="1px solid" borderColor="line" spacing={3}
        bg="surface">
        <IconButton aria-label="Back to chats" icon={<ArrowBackIcon boxSize={5} />} variant="icon"
          display={{ md: 'none' }} onClick={onBack} />
        <UserAvatar name={peer} online={contact && contact.online} />
        <Box flex={1} minW={0}>
          <Text fontWeight={700} noOfLines={1}>{displayName(peer)}</Text>
          <Text fontSize="sm" color="muted" noOfLines={1}>
            {isBot ? 'AI assistant' : contact && (contact.online ? 'Online' : ago(contact.last_activity))}
          </Text>
        </Box>
        {searching && (
          <Input size="sm" maxW="240px" h={9} autoFocus placeholder="Search this chat" aria-label="Search this chat"
            value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Escape' && toggleSearch()} />
        )}
        <IconButton aria-label={searching ? 'Close search' : 'Search this chat'} variant="icon"
          icon={searching ? <CloseIcon boxSize={3} /> : <SearchIcon />} onClick={toggleSearch} />
      </HStack>

      <Box
        ref={scroller}
        flex={1}
        overflowY="auto"
        px={{ base: 3, md: 6 }}
        py={5}
        sx={{ overflowAnchor: 'none' }}
        onScroll={({ currentTarget: el }) => {
          const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
          pinned.current = distance < 80;
          setAway(distance > 400);
        }}
      >
        <Box ref={content} maxW="820px" mx="auto">
          {!needle && <Intro peer={peer} />}
          {loading && !messages.length && <Center py={10}><Spinner color="accent" /></Center>}
          {needle && !shown.length && <Center color="muted" py={10}>No messages match “{query}”.</Center>}
          {shown.map((message, i) => {
            const previous = shown[i - 1];
            const newDay = !previous || day(previous.timestamp) !== day(message.timestamp);
            const grouped = !newDay && previous.from === message.from && message.timestamp - previous.timestamp < 120000;
            return (
              <Fragment key={message.uid}>
                {newDay && <Center my={5} fontSize="xs" color="muted" fontWeight={600}>{day(message.timestamp)}</Center>}
                <MessageBubble message={message} mine={message.from === username} grouped={grouped} session={session}
                  onRetry={() => retry(message)} onDownload={() => download(message.file)} />
              </Fragment>
            );
          })}
          {waiting && <Typing />}
          {suggest && (
            <Wrap mt={5} spacing={2}>
              {PROMPTS.map(prompt => (
                <Button key={prompt} size="sm" variant="quiet" borderRadius="full" isDisabled={!online}
                  onClick={() => sendText(prompt)}>
                  {prompt}
                </Button>
              ))}
            </Wrap>
          )}
        </Box>
      </Box>

      {away && (
        <IconButton aria-label="Jump to the latest message" icon={<ArrowDownIcon />} variant="quiet" borderRadius="full"
          position="absolute" right={{ base: 4, md: 8 }} bottom="104px" boxShadow="lg" onClick={toBottom} />
      )}
      {dragging && (
        <Center position="absolute" inset={3} zIndex={2} borderRadius="2xl" border="2px dashed" borderColor="accent" bg="tint"
          pointerEvents="none">
          <Text fontWeight={600}>Drop to encrypt and send</Text>
        </Center>
      )}

      <Composer peer={peer} disabled={!online} allowFiles={!isBot} uploading={uploading} onText={sendText} onFiles={sendFiles} />
    </Flex>
  );
}
