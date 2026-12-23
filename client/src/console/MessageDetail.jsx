import React from 'react';
import { Box, SimpleGrid, Text } from '@chakra-ui/react';

export default function MessageDetail({ route }) {
  if (!route || !route.text) {
    return (
      <Text color="muted" fontSize="sm" textAlign="center">
        Play the demo chat, or write from either side, and watch where each message goes.
      </Text>
    );
  }
  const crypto = [
    route.encrypted && !route.plain && `encrypted in ${route.encrypted}`,
    route.decrypted && `decrypted in ${route.decrypted}`,
  ].filter(Boolean).join(', ');
  return (
    <SimpleGrid columns={2} spacing={3}>
      <Box bg="surface" border="1px solid" borderColor="line" borderRadius="xl" px={4} py={3} minW={0}>
        <Text fontSize="xs" color="muted" mb={1}>In the browser{crypto && `: ${crypto}`}</Text>
        <Text fontSize="sm" noOfLines={2} overflowWrap="anywhere">{route.text}</Text>
      </Box>
      <Box bg="tint" border="1px solid" borderColor="line" borderRadius="xl" px={4} py={3} minW={0}>
        <Text fontSize="xs" color="muted" mb={1}>
          {route.plain ? 'On the servers: readable, because it’s for Jarvis' : 'On the servers'}
        </Text>
        <Text fontSize="xs" fontFamily="mono" color="accent" wordBreak="break-all" noOfLines={2}>{route.sealed || '…'}</Text>
      </Box>
    </SimpleGrid>
  );
}
