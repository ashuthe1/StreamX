import React, { useState } from 'react';
import { Box, Button, Center, Flex, Spinner, Stack, Text } from '@chakra-ui/react';
import { CheckIcon, CloseIcon } from '@chakra-ui/icons';
import { CHECKS, runCheck } from './suite';

const ICONS = {
  running: <Spinner size="xs" color="accent" />,
  passed: <CheckIcon color="accent" aria-label="Passed" />,
  failed: <CloseIcon color="red.300" boxSize={3} aria-label="Failed" />,
};

export default function Checks() {
  const [results, setResults] = useState({});
  const [running, setRunning] = useState(false);
  const finished = Object.values(results).filter(r => r.state !== 'running');
  const passed = finished.filter(r => r.state === 'passed').length;

  const run = async () => {
    setRunning(true);
    setResults({});
    for (const [name, check] of CHECKS) {
      setResults(all => ({ ...all, [name]: { state: 'running' } }));
      const result = await runCheck(check);
      setResults(all => ({ ...all, [name]: result }));
    }
    setRunning(false);
  };

  return (
    <Stack spacing={5}>
      <Flex align="center" gap={4}>
        <Text flex={1} color="muted" fontSize="sm">
          {finished.length
            ? `${passed} of ${CHECKS.length} passed`
            : 'Each check signs up its own users and runs against the live servers.'}
        </Text>
        <Button variant="primary" size="sm" onClick={run} isLoading={running} loadingText="Running">Run checks</Button>
      </Flex>
      <Stack spacing={4}>
        {CHECKS.map(([name]) => {
          const result = results[name];
          return (
            <Flex key={name} gap={3}>
              <Center boxSize={6} flexShrink={0}>
                {result ? ICONS[result.state] : <Box boxSize={2} borderRadius="full" bg="ink.500" />}
              </Center>
              <Box flex={1} minW={0}>
                <Text fontWeight={600} fontSize="sm">{name}</Text>
                {result && result.detail && (
                  <Text fontSize="sm" color={result.state === 'failed' ? 'red.300' : 'muted'}>{result.detail}</Text>
                )}
              </Box>
              {result && result.ms && <Text fontFamily="mono" fontSize="xs" color="muted">{(result.ms / 1000).toFixed(1)} s</Text>}
            </Flex>
          );
        })}
      </Stack>
    </Stack>
  );
}
