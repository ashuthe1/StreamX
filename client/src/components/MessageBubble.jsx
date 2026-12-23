import React from 'react';
import { Box, Button, Flex, HStack, Text } from '@chakra-ui/react';
import { CheckIcon, DownloadIcon, TimeIcon, WarningIcon } from '@chakra-ui/icons';
import { FaLock } from 'react-icons/fa';
import { size, time } from '../lib/format';

function Content({ message, onDownload }) {
  if (message.locked) {
    return (
      <HStack color="muted" fontSize="sm">
        <FaLock size={11} />
        <Text>Locked. This was encrypted for a different key.</Text>
      </HStack>
    );
  }
  if (message.file) {
    return (
      <HStack as="button" onClick={onDownload} spacing={3} textAlign="left" py={1}
        aria-label={`Download ${message.file.name}`} _hover={{ opacity: 0.85 }}>
        <Flex boxSize={9} borderRadius="lg" bg="blackAlpha.400" align="center" justify="center" flexShrink={0}>
          <DownloadIcon />
        </Flex>
        <Box minW={0}>
          <Text fontWeight={600} fontSize="sm" wordBreak="break-all">{message.file.name}</Text>
          <Text fontSize="xs" opacity={0.75}>{size(message.file.size)}</Text>
        </Box>
      </HStack>
    );
  }
  return <Text whiteSpace="pre-wrap" overflowWrap="anywhere" lineHeight={1.5}>{message.text}</Text>;
}

export default function MessageBubble({ message, mine, grouped, onRetry, onDownload }) {
  const failed = message.state === 'failed';
  return (
    <Flex direction="column" align={mine ? 'flex-end' : 'flex-start'} mt={grouped ? 1 : 4}>
      <Box
        maxW={{ base: '86%', md: '68%' }}
        bg={mine ? 'brand.700' : 'raised'}
        px={3.5}
        py={2}
        borderRadius="2xl"
        borderBottomRightRadius={mine ? 'md' : '2xl'}
        borderBottomLeftRadius={mine ? '2xl' : 'md'}
      >
        <Content message={message} onDownload={onDownload} />
        <HStack justify="flex-end" spacing={1.5} fontSize="11px" mt={0.5} color={mine ? 'brand.100' : 'muted'}>
          <Text>{time(message.timestamp)}</Text>
          {message.state === 'sending' && <TimeIcon aria-label="Sending" />}
          {message.state === 'sent' && <CheckIcon aria-label="Sent" />}
        </HStack>
      </Box>
      {failed && (
        <HStack fontSize="xs" color="red.300" mt={1}>
          <WarningIcon />
          <Text>Not sent. {message.reason}.</Text>
          <Button size="xs" variant="link" color="red.200" onClick={onRetry}>Try again</Button>
        </HStack>
      )}
    </Flex>
  );
}
