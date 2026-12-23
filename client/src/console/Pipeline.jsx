import React from 'react';
import { Box, Code, Flex, Grid, Text } from '@chakra-ui/react';

const STAGES = [
  ['encrypted', 'Encrypted', 'in the sender’s browser'],
  ['received', 'Received', 'by the WebSocket server'],
  ['kafka', 'Queued', 'in Kafka'],
  ['redis', 'Fanned out', 'over Redis'],
  ['delivered', 'Delivered', 'to the recipient'],
  ['decrypted', 'Decrypted', 'in their browser'],
  ['persisted', 'Stored', 'in Postgres'],
];

const ms = value => `${value.toFixed(1)} ms`;

function describe(uid, traces, users) {
  const copies = Object.values(users).map(u => u.messages[uid]).filter(Boolean);
  const sent = copies.find(m => m.encryptMs !== undefined);
  const opened = copies.find(m => m.cryptoMs !== undefined && !m.state);
  const stages = {};
  const own = traces.filter(t => t.uid === uid);
  const start = own.length ? Math.min(...own.map(t => t.at)) : 0;
  for (const t of own) {
    if (!stages[t.stage]) stages[t.stage] = { when: `+${t.at - start} ms`, where: t.server, detail: t.detail };
  }
  if (sent) stages.encrypted = { when: ms(sent.encryptMs), where: 'browser', detail: 'ML-KEM-768 + AES-GCM, both copies' };
  if (opened) stages.decrypted = { when: ms(opened.cryptoMs), where: 'browser', detail: 'with the recipient’s private key' };
  const sealed = (sent && sent.sealed) || (copies[0] && copies[0].raw);
  return { stages, sealed, text: copies[0] && copies[0].text };
}

export default function Pipeline({ uid, traces, users }) {
  if (!uid) {
    return (
      <Box px={6} py={8} borderBottom="1px solid" borderColor="line">
        <Text fontWeight={600}>No message selected</Text>
        <Text color="muted" fontSize="sm" mt={1}>Send one, or click a message or event to see its path.</Text>
      </Box>
    );
  }
  const { stages, sealed, text } = describe(uid, traces, users);
  return (
    <Box px={6} py={5} borderBottom="1px solid" borderColor="line" overflowY="auto" flexShrink={0} maxH="60%">
      <Box as="ol" listStyleType="none">
        {STAGES.map(([id, title, place]) => {
          const stage = stages[id];
          const offline = id === 'delivered' && !stage && stages.offline;
          return (
            <Grid as="li" key={id} templateColumns="14px 260px 74px 74px 1fr" columnGap={3} alignItems="center" py={1}
              fontSize="sm" opacity={stage || offline ? 1 : 0.45}>
              <Box boxSize={2.5} borderRadius="full" bg={stage ? 'accent' : offline ? 'orange.300' : 'ink.500'} />
              <Text noOfLines={1}>
                <Text as="span" fontWeight={600}>{title}</Text>{' '}
                <Text as="span" color="muted" fontSize="xs">{place}</Text>
              </Text>
              <Text fontFamily="mono" fontSize="xs" textAlign="right">{stage ? stage.when : ''}</Text>
              <Text fontSize="xs">{stage ? stage.where : ''}</Text>
              <Text fontSize="xs" color="muted" noOfLines={1}>{stage ? stage.detail : offline ? offline.detail : ''}</Text>
            </Grid>
          );
        })}
      </Box>
      {sealed && (
        <Flex gap={4} mt={4} direction={{ base: 'column', md: 'row' }}>
          {[['What the users see', text], ['What the server sees', sealed.message || sealed.encrypted_message]].map(([label, value]) => (
            <Box key={label} flex={1} minW={0}>
              <Text fontSize="xs" color="muted" mb={1}>{label}</Text>
              <Code display="block" bg="raised" color="strong" p={3} borderRadius="lg" fontSize="xs" fontFamily="mono"
                wordBreak="break-all" noOfLines={3}>{value}</Code>
            </Box>
          ))}
        </Flex>
      )}
    </Box>
  );
}
