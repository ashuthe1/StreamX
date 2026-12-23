import React, { useEffect, useState } from 'react';
import { Box, Button, Center, Flex, HStack, IconButton, Image, Link, Spinner, Text } from '@chakra-ui/react';
import { CheckIcon, CopyIcon, DownloadIcon, TimeIcon, WarningIcon } from '@chakra-ui/icons';
import { FaLock } from 'react-icons/fa';
import { size, time } from '../lib/format';

const IMAGE = /^image\/(png|jpeg|gif|webp)$/;
const MAX_PREVIEW = 8 * 1024 * 1024;
const URL_PATTERN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,!?)\]])/g;

function Linkified({ text }) {
  return text.split(URL_PATTERN).map((part, i) =>
    i % 2 ? (
      <Link key={i} href={part} isExternal textDecoration="underline" textUnderlineOffset="2px">{part}</Link>
    ) : (
      part
    )
  );
}

function FileRow({ file, onDownload }) {
  return (
    <HStack as="button" onClick={onDownload} spacing={3} textAlign="left" py={1} aria-label={`Download ${file.name}`}
      _hover={{ opacity: 0.85 }}>
      <Center boxSize={10} borderRadius="lg" border="1px solid" borderColor="currentColor" flexShrink={0}><DownloadIcon /></Center>
      <Box minW={0}>
        <Text fontWeight={600} fontSize="sm" wordBreak="break-all">{file.name}</Text>
        <Text fontSize="xs" opacity={0.8}>{size(file.size)}</Text>
      </Box>
    </HStack>
  );
}

function Picture({ file, session, onDownload }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl;
    let stale = false;
    session.downloadFile(file).then(
      blob => {
        if (stale) return;
        objectUrl = URL.createObjectURL(new Blob([blob], { type: file.type }));
        setUrl(objectUrl);
      },
      () => !stale && setFailed(true)
    );
    return () => {
      stale = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [file, session]);

  if (failed) return <FileRow file={file} onDownload={onDownload} />;
  if (!url) return <Center w="240px" h="160px" bg="blackAlpha.300" borderRadius="lg"><Spinner /></Center>;
  return (
    <Box as="button" display="block" onClick={onDownload} aria-label={`Download ${file.name}`}>
      <Image src={url} alt={file.name} maxH="320px" maxW="full" borderRadius="lg" onError={() => setFailed(true)} />
    </Box>
  );
}

function Content({ message, session, onDownload }) {
  if (message.locked) {
    return (
      <HStack fontSize="sm" opacity={0.8}>
        <FaLock size={11} />
        <Text>Locked. This was encrypted for a different key.</Text>
      </HStack>
    );
  }
  const { file } = message;
  if (file && IMAGE.test(file.type) && file.size <= MAX_PREVIEW) {
    return <Picture file={file} session={session} onDownload={onDownload} />;
  }
  if (file) return <FileRow file={file} onDownload={onDownload} />;
  return (
    <Text as="div" whiteSpace="pre-wrap" overflowWrap="anywhere" lineHeight={1.5}>
      <Linkified text={message.text || ''} />
    </Text>
  );
}

export default function MessageBubble({ message, mine, grouped, session, onRetry, onDownload }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Flex direction="column" align={mine ? 'flex-end' : 'flex-start'} mt={grouped ? 1 : 4} role="group">
      <Flex align="center" gap={1} direction={mine ? 'row-reverse' : 'row'} maxW={{ base: '92%', md: '76%' }}>
        <Box
          minW={0}
          bg={mine ? 'bubble' : 'surface'}
          color={mine ? 'onBubble' : 'strong'}
          border="1px solid"
          borderColor={mine ? 'transparent' : 'line'}
          px={3.5}
          py={2}
          borderRadius="2xl"
          borderBottomRightRadius={mine ? 'md' : '2xl'}
          borderBottomLeftRadius={mine ? '2xl' : 'md'}
        >
          <Content message={message} session={session} onDownload={onDownload} />
          <HStack justify="flex-end" spacing={1.5} fontSize="11px" mt={0.5} color={mine ? 'onBubbleMuted' : 'muted'}>
            <Text>{time(message.timestamp)}</Text>
            {message.state === 'sending' && <TimeIcon aria-label="Sending" />}
            {message.state === 'sent' && <CheckIcon aria-label="Sent" />}
          </HStack>
        </Box>
        {message.text && (
          <IconButton size="sm" variant="icon" aria-label={copied ? 'Copied' : 'Copy message'} opacity={copied ? 1 : 0}
            icon={copied ? <CheckIcon /> : <CopyIcon />} _groupHover={{ opacity: 1 }} _focusVisible={{ opacity: 1 }}
            onClick={() => navigator.clipboard.writeText(message.text).then(() => setCopied(true), () => {})} />
        )}
      </Flex>
      {message.state === 'failed' && (
        <HStack fontSize="xs" color="danger" mt={1}>
          <WarningIcon />
          <Text>Not sent. {message.reason}.</Text>
          <Button size="xs" variant="link" color="danger" onClick={onRetry}>Try again</Button>
        </HStack>
      )}
    </Flex>
  );
}
