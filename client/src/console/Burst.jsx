import React, { useState } from 'react';
import { Box, Button, HStack, Progress, Select, SimpleGrid, Stack, Text } from '@chakra-ui/react';

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

export default function Burst({ ready, send, listen }) {
  const [count, setCount] = useState(50);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    const id = crypto.randomUUID().slice(0, 4);
    const starts = new Map();
    const latencies = [];
    const update = done => setResult({ total: count, latencies: [...latencies].sort((a, b) => a - b), done });
    update(false);

    let finish;
    const all = new Promise(resolve => {
      finish = resolve;
    });
    const stop = listen(({ text }) => {
      if (!starts.has(text)) return;
      latencies.push(performance.now() - starts.get(text));
      starts.delete(text);
      update(false);
      if (latencies.length === count) finish();
    });
    for (let i = 1; i <= count; i += 1) {
      const text = `burst ${id} #${i}`;
      starts.set(text, performance.now());
      send(text);
    }
    await Promise.race([all, new Promise(resolve => setTimeout(resolve, 20000))]);
    stop();
    update(true);
    setRunning(false);
  };

  const { latencies = [], total = 0, done } = result || {};
  const stats = latencies.length ? [
    ['Delivered', `${latencies.length} of ${total}`],
    ['Median', `${Math.round(percentile(latencies, 0.5))} ms`],
    ['95th percentile', `${Math.round(percentile(latencies, 0.95))} ms`],
    ['Slowest', `${Math.round(latencies[latencies.length - 1])} ms`],
  ] : [];

  return (
    <Stack spacing={6}>
      <Text color="muted" fontSize="sm" maxW="60ch">
        Alice sends every message at once. Times run from pressing send to Bob having it decrypted.
      </Text>
      <HStack>
        <Select size="sm" w="150px" borderColor="line" borderRadius="lg" value={count} aria-label="Messages to send"
          isDisabled={running} onChange={e => setCount(Number(e.target.value))}>
          {[10, 50, 200].map(n => <option key={n} value={n}>{n} messages</option>)}
        </Select>
        <Button size="sm" variant="primary" onClick={run} isLoading={running} loadingText="Sending" isDisabled={!ready}>
          Send burst
        </Button>
      </HStack>
      {!ready && <Text fontSize="sm" color="orange.300">Both users need to be online.</Text>}
      {result && (
        <Stack spacing={5}>
          <Progress value={latencies.length} max={total} size="sm" borderRadius="full" bg="raised"
            colorScheme={done && latencies.length < total ? 'red' : 'brand'} aria-label="Messages delivered" />
          <SimpleGrid columns={{ base: 2, xl: 4 }} spacing={4}>
            {stats.map(([label, value]) => (
              <Box key={label}>
                <Text fontSize="sm" color="muted">{label}</Text>
                <Text fontSize="2xl" fontWeight={700}>{value}</Text>
              </Box>
            ))}
          </SimpleGrid>
        </Stack>
      )}
    </Stack>
  );
}
