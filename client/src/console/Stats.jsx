import React from 'react';
import { Box, SimpleGrid, Text } from '@chakra-ui/react';

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

// Milliseconds from a server receiving each message to it reaching a stage.
function delays(traces, stage) {
  const received = {};
  const out = [];
  for (const trace of traces) {
    if (trace.stage === 'received') received[trace.uid] = trace.at;
  }
  for (const trace of traces) {
    if (trace.stage === stage && received[trace.uid]) out.push(trace.at - received[trace.uid]);
  }
  return out;
}

const ms = value => (value === null ? '–' : `${value < 10 ? Number(value.toFixed(1)) : Math.round(value)} ms`);

export default function Stats({ traces, users }) {
  const encrypted = Object.values(users).flatMap(user => Object.values(user.messages)).map(m => m.encryptMs).filter(Boolean);
  const stats = [
    ['Messages', traces.filter(t => t.stage === 'received').length],
    ['To encrypt', ms(median(encrypted))],
    ['To deliver', ms(median(delays(traces, 'delivered')))],
    ['To store', ms(median(delays(traces, 'persisted')))],
  ];
  return (
    <SimpleGrid columns={4} borderBottom="1px solid" borderColor="line" bg="surface" flexShrink={0}>
      {stats.map(([label, value]) => (
        <Box key={label} px={{ base: 3, md: 5 }} py={2.5}>
          <Text fontSize="xs" color="muted" noOfLines={1}>{label}</Text>
          <Text fontFamily="heading" fontSize="xl" fontWeight={700} lineHeight={1.2} sx={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Text>
        </Box>
      ))}
    </SimpleGrid>
  );
}
