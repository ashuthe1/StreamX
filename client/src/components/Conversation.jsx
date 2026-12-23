import React, { Fragment, useEffect, useRef, useState } from 'react';
import {
  Box, Center, Flex, HStack, Heading, IconButton, Input, Spinner, Stack, Text, Textarea, useToast,
} from '@chakra-ui/react';
import { ArrowBackIcon, AttachmentIcon, CloseIcon, SearchIcon } from '@chakra-ui/icons';
import { FaLock, FaPaperPlane } from 'react-icons/fa';
import MessageBubble from './MessageBubble';
import UserAvatar from './UserAvatar';
import { ago, day } from '../lib/format';
import { downloadBlob } from '../lib/keys';
import { BOT } from '../lib/session';

function Empty() {
  return (
    <Center flex={1} display={{ base: 'none', md: 'flex' }} px={6}>
      <Stack align="center" textAlign="center" spacing={3} maxW="34ch">
        <Heading size="md">Pick someone to talk to</Heading>
        <Text color="muted">Choose a person on the left, or ask ChatBot a question.</Text>
      </Stack>
    </Center>
  );
}

function Composer({ peer, disabled, onText, onFile }) {
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const input = useRef(null);
  const picker = useRef(null);
  const isBot = peer === BOT;

  useEffect(() => {
    input.current.style.height = 'auto';
    input.current.style.height = `${Math.min(input.current.scrollHeight, 160)}px`;
  }, [text]);

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onText(trimmed);
    setText('');
  };

  const pick = async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    await onFile(file);
    setUploading(false);
  };

  return (
    <Box px={{ base: 3, md: 6 }} pb={{ base: 3, md: 5 }} pt={2}>
      <HStack align="flex-end" bg="raised" border="1px solid" borderColor="line" borderRadius="2xl" p={2}
        _focusWithin={{ borderColor: 'accent' }}>
        {!isBot && (
          <>
            <input ref={picker} type="file" hidden onChange={pick} />
            <IconButton aria-label="Attach a file" icon={<AttachmentIcon />} variant="ghost" color="muted"
              _hover={{ bg: 'ink.600', color: 'strong' }} isLoading={uploading} isDisabled={disabled}
              onClick={() => picker.current.click()} />
          </>
        )}
        <Textarea
          ref={input}
          variant="unstyled"
          rows={1}
          minH="40px"
          py={2}
          px={2}
          resize="none"
          autoFocus
          aria-label={`Message ${peer}`}
          placeholder={`Message ${peer}`}
          _placeholder={{ color: 'muted' }}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <IconButton aria-label="Send" icon={<FaPaperPlane />} variant="primary" onClick={submit}
          isDisabled={disabled || !text.trim()} />
      </HStack>
    </Box>
  );
}

export default function Conversation({ chat, username, peer, contact, onBack }) {
  const toast = useToast({ position: 'top', duration: 5000, isClosable: true });
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const scroller = useRef(null);
  const pinned = useRef(true);
  const { messages, session, send, retry, loading } = chat;

  useEffect(() => {
    if (pinned.current && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages]);

  if (!peer) return <Empty />;

  const isBot = peer === BOT;
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? messages.filter(m => `${m.text || ''} ${m.file ? m.file.name : ''}`.toLowerCase().includes(needle))
    : messages;
  const waiting = isBot && messages.length > 0
    && messages[messages.length - 1].from === username && messages[messages.length - 1].state === 'sent';

  const sendFile = async file => {
    try {
      const uploaded = await session.uploadFile(file);
      await send(peer, { file: uploaded });
    } catch (e) {
      toast({ status: 'error', title: `Couldn't send ${file.name}`, description: e.message });
    }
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

  return (
    <Flex as="main" direction="column" flex={1} minW={0}>
      <HStack px={{ base: 3, md: 6 }} h="72px" flexShrink={0} borderBottom="1px solid" borderColor="line" spacing={3}>
        <IconButton aria-label="Back to people" icon={<ArrowBackIcon boxSize={5} />} variant="ghost" color="muted"
          display={{ md: 'none' }} onClick={onBack} _hover={{ bg: 'raised' }} />
        <UserAvatar name={peer} online={contact && contact.online} />
        <Box flex={1} minW={0}>
          <Text fontWeight={700} noOfLines={1}>{peer}</Text>
          <Text fontSize="sm" color="muted" noOfLines={1}>
            {isBot ? 'AI assistant' : contact && (contact.online ? 'Online' : ago(contact.last_activity))}
          </Text>
        </Box>
        {searching && (
          <Input size="sm" maxW="240px" h={9} autoFocus placeholder="Search this chat" aria-label="Search this chat"
            value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Escape' && toggleSearch()} />
        )}
        <IconButton aria-label={searching ? 'Close search' : 'Search this chat'} variant="ghost" color="muted"
          icon={searching ? <CloseIcon boxSize={3} /> : <SearchIcon />} onClick={toggleSearch}
          _hover={{ bg: 'raised', color: 'strong' }} />
      </HStack>

      <Box
        ref={scroller}
        flex={1}
        overflowY="auto"
        sx={{ overflowAnchor: 'none' }}
        px={{ base: 3, md: 6 }}
        py={5}
        onScroll={({ currentTarget: el }) => {
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        <Center mb={6}>
          <HStack fontSize="sm" color="muted" textAlign="center">
            {!isBot && <FaLock size={11} />}
            <Text>
              {isBot
                ? "ChatBot reads what you write, so this chat isn't end-to-end encrypted."
                : `Only you and ${peer} can read these messages.`}
            </Text>
          </HStack>
        </Center>
        {loading && !messages.length && <Center py={10}><Spinner color="accent" /></Center>}
        {needle && !shown.length && <Center color="muted">No messages match “{query}”.</Center>}
        {shown.map((message, i) => {
          const previous = shown[i - 1];
          const newDay = !previous || day(previous.timestamp) !== day(message.timestamp);
          const grouped = !newDay && previous.from === message.from && message.timestamp - previous.timestamp < 120000;
          return (
            <Fragment key={message.uid}>
              {newDay && <Center my={5} fontSize="xs" color="muted" fontWeight={600}>{day(message.timestamp)}</Center>}
              <MessageBubble message={message} mine={message.from === username} grouped={grouped}
                onRetry={() => retry(message)} onDownload={() => download(message.file)} />
            </Fragment>
          );
        })}
        {waiting && <Text mt={3} fontSize="sm" color="muted" role="status">ChatBot is typing…</Text>}
      </Box>

      <Composer
        peer={peer}
        disabled={chat.status !== 'online'}
        onText={text => {
          pinned.current = true;
          send(peer, { text });
        }}
        onFile={sendFile}
      />
    </Flex>
  );
}
