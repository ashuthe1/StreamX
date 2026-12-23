import React, { useState } from 'react';
import {
  Badge, Box, Flex, HStack, IconButton, Input, InputGroup, InputLeftElement, Stack, Tab, TabList,
  TabPanel, TabPanels, Tabs, Text, Tooltip,
} from '@chakra-ui/react';
import { SearchIcon, SettingsIcon } from '@chakra-ui/icons';
import { FaSignOutAlt } from 'react-icons/fa';
import Brand from './Brand';
import UserAvatar from './UserAvatar';
import { ago, time } from '../lib/format';
import { BOT } from '../lib/session';

const STATUS = { online: 'Connected', connecting: 'Connecting…', offline: 'Reconnecting…' };

const rank = (contact, unread) =>
  (contact.username === BOT ? 4 : 0) + (unread[contact.username] ? 2 : 0) + (contact.online ? 1 : 0);

function Contact({ contact, unread, selected, onClick }) {
  const isBot = contact.username === BOT;
  return (
    <HStack
      as="button"
      onClick={onClick}
      aria-current={selected || undefined}
      w="full"
      px={3}
      py={2.5}
      spacing={3}
      textAlign="left"
      borderRadius="xl"
      bg={selected ? 'ink.600' : 'transparent'}
      _hover={{ bg: selected ? 'ink.600' : 'raised' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent' }}
    >
      <UserAvatar name={contact.username} online={contact.online} />
      <Box flex={1} minW={0}>
        <Text fontWeight={600} noOfLines={1}>{contact.username}</Text>
        <Text fontSize="sm" color="muted" noOfLines={1}>
          {isBot ? 'AI assistant' : contact.online ? 'Online' : ago(contact.last_activity)}
        </Text>
      </Box>
      {unread > 0 && (
        <Badge bg="accent" color="ink.900" borderRadius="full" px={2} aria-label={`${unread} unread`}>{unread}</Badge>
      )}
    </HStack>
  );
}

export default function Sidebar({
  username, status, contacts, activities, unread, peer, onSelect, onSettings, onLogout,
}) {
  const [query, setQuery] = useState('');
  const visible = contacts
    .filter(c => c.username.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => rank(b, unread) - rank(a, unread) || (b.last_activity || 0) - (a.last_activity || 0));

  return (
    <Flex
      as="aside"
      direction="column"
      w={{ base: 'full', md: '320px' }}
      flexShrink={0}
      display={{ base: peer ? 'none' : 'flex', md: 'flex' }}
      bg="surface"
      borderRight="1px solid"
      borderColor="line"
    >
      <Box px={5} pt={5} pb={3}><Brand /></Box>
      <Tabs variant="unstyled" display="flex" flexDirection="column" flex={1} minH={0} isLazy>
        <TabList px={5} gap={5} borderBottom="1px solid" borderColor="line">
          {['People', 'Activity'].map(label => (
            <Tab key={label} px={0} py={2.5} fontSize="sm" fontWeight={600} color="muted" mb="-1px"
              borderBottom="2px solid transparent" _selected={{ color: 'strong', borderColor: 'accent' }}>
              {label}
            </Tab>
          ))}
        </TabList>
        <TabPanels flex={1} minH={0} overflowY="auto">
          <TabPanel px={3} py={3}>
            <InputGroup mb={3} size="sm">
              <InputLeftElement h="full" pointerEvents="none"><SearchIcon color="muted" boxSize={3} /></InputLeftElement>
              <Input h={9} placeholder="Find someone" aria-label="Find someone" value={query}
                onChange={e => setQuery(e.target.value)} />
            </InputGroup>
            <Stack spacing={0.5}>
              {visible.map(c => (
                <Contact key={c.username} contact={c} unread={unread[c.username]}
                  selected={c.username === peer} onClick={() => onSelect(c.username)} />
              ))}
            </Stack>
            {query && !visible.length && (
              <Text color="muted" fontSize="sm" px={3} py={2}>No one matches “{query}”.</Text>
            )}
          </TabPanel>
          <TabPanel px={5} py={4}>
            <Stack spacing={3}>
              {activities.map((a, i) => (
                <Flex key={a.id || i} justify="space-between" fontSize="sm" gap={3}>
                  <Text noOfLines={1}>
                    <Text as="span" fontWeight={600}>{a.username}</Text>{' '}
                    <Text as="span" color="muted">{a.action === 'online' ? 'came online' : 'went offline'}</Text>
                  </Text>
                  <Text color="muted" flexShrink={0}>{time(a.timestamp * 1000)}</Text>
                </Flex>
              ))}
              {!activities.length && <Text color="muted" fontSize="sm">Nothing has happened yet.</Text>}
            </Stack>
          </TabPanel>
        </TabPanels>
      </Tabs>
      <HStack px={4} py={3} borderTop="1px solid" borderColor="line" spacing={3}>
        <UserAvatar name={username} online={status === 'online'} size={9} />
        <Box flex={1} minW={0}>
          <Text fontWeight={600} fontSize="sm" noOfLines={1}>{username}</Text>
          <Text fontSize="xs" color={status === 'online' ? 'muted' : 'orange.300'} role="status">{STATUS[status]}</Text>
        </Box>
        {[['Settings', <SettingsIcon />, onSettings], ['Log out', <FaSignOutAlt />, onLogout]].map(([label, icon, onClick]) => (
          <Tooltip key={label} label={label}>
            <IconButton aria-label={label} icon={icon} onClick={onClick} size="sm" variant="ghost" color="muted"
              _hover={{ bg: 'raised', color: 'strong' }} />
          </Tooltip>
        ))}
      </HStack>
    </Flex>
  );
}
