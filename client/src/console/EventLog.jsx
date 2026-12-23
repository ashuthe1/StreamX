import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Checkbox, Flex, Grid, Text } from '@chakra-ui/react';
import { displayName } from '../lib/session';
import { nameOf } from './demo';

const clock = at => new Date(at).toTimeString().slice(0, 8) + `.${String(at % 1000).padStart(3, '0')}`;
const short = name => nameOf(displayName(name.replace(/-[0-9a-f]{6}$/, '')));

export default function EventLog({ traces, selected, onSelect, onClear }) {
  const [only, setOnly] = useState(false);
  const scroller = useRef(null);
  const pinned = useRef(true);
  const shown = (only && selected ? traces.filter(t => t.uid === selected) : traces).slice(-200);

  useEffect(() => {
    if (pinned.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [traces]);

  return (
    <Flex direction="column" flex={1} minH={0}>
      <Flex px={5} py={2} align="center" gap={5}>
        <Text fontSize="sm" color="muted" flex={1}>{traces.length} {traces.length === 1 ? 'event' : 'events'}</Text>
        <Checkbox size="sm" colorScheme="brand" isChecked={only} onChange={e => setOnly(e.target.checked)}>Selected message only</Checkbox>
        <Button size="xs" variant="quiet" onClick={onClear} isDisabled={!traces.length}>Clear</Button>
      </Flex>
      <Box ref={scroller} flex={1} overflow="auto" px={3} pb={3} fontFamily="mono" fontSize="xs"
        onScroll={({ currentTarget: el }) => {
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}>
        {shown.map((t, i) => (
          <Grid as="button" key={`${t.uid}-${t.stage}-${t.at}-${i}`} onClick={() => onSelect(t.uid)} w="full" minW="560px"
            textAlign="left" templateColumns="92px 60px 76px 150px minmax(180px, 1fr)" columnGap={3} px={2} py={1} borderRadius="md"
            bg={t.uid === selected ? 'tint' : 'transparent'} _hover={{ bg: t.uid === selected ? 'tint' : 'raised' }}>
            <Text color="muted">{clock(t.at)}</Text>
            <Text>{t.server}</Text>
            <Text fontWeight={500} color={t.stage === 'offline' ? 'warn' : 'accent'}>{t.stage}</Text>
            <Text noOfLines={1}>{short(t.from)} → {short(t.to)}</Text>
            <Text noOfLines={1} color="muted">{t.detail}</Text>
          </Grid>
        ))}
      </Box>
    </Flex>
  );
}
