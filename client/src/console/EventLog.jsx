import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Checkbox, Flex, Grid, Text } from '@chakra-ui/react';

const COLORS = {
  received: 'blue.200', kafka: 'orange.200', redis: 'red.300', delivered: 'brand.300', persisted: 'purple.200', offline: 'yellow.200',
};

const clock = at => new Date(at).toISOString().slice(11, 23);

export default function EventLog({ traces, selected, onSelect, onClear }) {
  const [only, setOnly] = useState(false);
  const scroller = useRef(null);
  const pinned = useRef(true);
  const shown = (only && selected ? traces.filter(t => t.uid === selected) : traces).slice(-200);

  useEffect(() => {
    if (pinned.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [traces]);

  return (
    <Flex direction="column" flex={1} minH="200px">
      <Flex px={6} py={2.5} align="center" gap={5}>
        <Text fontWeight={600} fontSize="sm" flex={1}>
          Server events <Text as="span" color="muted" fontWeight={400}>{traces.length}</Text>
        </Text>
        <Checkbox size="sm" colorScheme="brand" isChecked={only} onChange={e => setOnly(e.target.checked)}>
          Selected message only
        </Checkbox>
        <Button size="xs" variant="quiet" onClick={onClear}>Clear</Button>
      </Flex>
      <Box ref={scroller} flex={1} overflow="auto" px={4} pb={4} fontFamily="mono" fontSize="xs"
        onScroll={({ currentTarget: el }) => {
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}>
        {!shown.length && <Text px={2} color="muted" fontFamily="body" fontSize="sm">Waiting for events.</Text>}
        {shown.map((t, i) => (
          <Grid as="button" key={`${t.uid}-${t.stage}-${t.at}-${i}`} onClick={() => onSelect(t.uid)} w="full" minW="620px" textAlign="left"
            templateColumns="92px 60px 76px 64px minmax(150px, 1fr) minmax(150px, 1fr)" columnGap={3} px={2} py={1} borderRadius="md"
            bg={t.uid === selected ? 'ink.600' : 'transparent'} _hover={{ bg: 'raised' }}>
            <Text color="muted">{clock(t.at)}</Text>
            <Text>{t.server}</Text>
            <Text color={COLORS[t.stage]}>{t.stage}</Text>
            <Text color="muted">{t.uid.slice(0, 8)}</Text>
            <Text noOfLines={1}>{t.from} → {t.to}</Text>
            <Text noOfLines={1} color="muted">{t.detail}</Text>
          </Grid>
        ))}
      </Box>
    </Flex>
  );
}
