import React, { useState } from 'react';
import { Box, Button, Flex, Stack, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr } from '@chakra-ui/react';
import { runBenchmark } from '../kyber/benchmark';

const ms = value => `${value >= 1 ? value.toFixed(2) : value.toFixed(3)} ms`;
const ratio = value => (value >= 10 ? `${Math.round(value)}x` : `${value.toFixed(1)}x`);

const TABLES = [
  {
    title: 'Polynomial arithmetic of key generation',
    note: 'The part the NTT and Montgomery reduction speed up.',
    columns: ['Schoolbook', 'NTT + Montgomery', 'Ours', 'Ours vs schoolbook'],
    row: ({ arithmetic: a }) => [ms(a.schoolbook), ms(a.paper), ms(a.ours), ratio(a.schoolbook / a.ours)],
  },
  {
    title: 'Key generation with hashing',
    note: 'Once the arithmetic is fast, SHA-3 takes most of the time.',
    columns: ['Schoolbook', 'NTT + Montgomery', 'Ours', 'Ours vs schoolbook'],
    row: ({ keygen: a }) => [ms(a.schoolbook), ms(a.paper), ms(a.ours), ratio(a.schoolbook / a.ours)],
  },
  {
    title: 'What the chat runs',
    note: 'The chat uses ML-KEM-768. A known key is one it has already expanded.',
    columns: ['New keys', 'Encapsulate', 'with a known key', 'Decapsulate', 'with a known key'],
    row: ({ operations: o }) => [o.generate, o.encapsulate, o.encapsulateAgain, o.decapsulate, o.decapsulateAgain].map(ms),
  },
];

export default function KyberBench() {
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setResults([]);
    await runBenchmark({ onProgress: setResults, duration: 40 });
    setRunning(false);
  };

  return (
    <Stack spacing={6}>
      <Flex align="center" gap={4}>
        <Text flex={1} color="muted" fontSize="sm">
          Times our Kyber in this browser. It takes about 10 seconds and the page may stutter.
        </Text>
        <Button variant="primary" size="sm" onClick={run} isLoading={running} loadingText="Running">Run benchmark</Button>
      </Flex>
      {results.length > 0 && TABLES.map(({ title, note, columns, row }) => (
        <Box key={title}>
          <Text fontWeight={600} fontSize="sm">{title}</Text>
          <Text color="muted" fontSize="sm" mb={1}>{note}</Text>
          <TableContainer>
            <Table size="sm" variant="unstyled">
              <Thead>
                <Tr borderBottom="1px solid" borderColor="line">
                  <Th pl={0} />
                  {columns.map((column, i) => (
                    <Th key={`${column}-${i}`} isNumeric textTransform="none" letterSpacing={0} color="muted" fontFamily="body">{column}</Th>
                  ))}
                </Tr>
              </Thead>
              <Tbody>
                {results.map(result => (
                  <Tr key={result.name}>
                    <Td pl={0}>{result.name}</Td>
                    {row(result).map((value, i) => (
                      <Td key={i} isNumeric sx={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Td>
                    ))}
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        </Box>
      ))}
    </Stack>
  );
}
