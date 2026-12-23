import React, { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert, AlertIcon, Box, Button, Center, CloseButton, Flex, IconButton, Image, Spinner, Stack, Text, Tooltip, useToast,
} from '@chakra-ui/react';
import { FaCog, FaCommentAlt, FaSignOutAlt } from 'react-icons/fa';
import { api } from '../lib/api';
import { signedIn } from '../lib/prefs';
import { useChat } from '../lib/useChat';

function RailButton({ label, badge, ...props }) {
  return (
    <Box position="relative">
      <Tooltip label={label} placement="right">
        <IconButton aria-label={label} variant="icon" boxSize={10} {...props} />
      </Tooltip>
      {badge > 0 && (
        <Center position="absolute" top={-0.5} right={-0.5} minW={5} h={5} px={1} borderRadius="full" bg="accent"
          color="onAccent" fontSize="xs" fontWeight={700} pointerEvents="none">
          {badge}
        </Center>
      )}
    </Box>
  );
}

function Rail({ unread, hiddenOnMobile, onLogout }) {
  const { pathname } = useLocation();
  const active = path => (pathname === path ? { bg: 'hover', color: 'accent', 'aria-current': 'page' } : {});
  return (
    <Flex
      as="nav"
      aria-label="Main"
      display={{ base: hiddenOnMobile ? 'none' : 'flex', md: 'flex' }}
      order={{ base: 2, md: 0 }}
      direction={{ base: 'row', md: 'column' }}
      align="center"
      justify={{ base: 'space-around', md: 'flex-start' }}
      gap={2}
      w={{ base: 'full', md: '68px' }}
      py={{ base: 2, md: 4 }}
      flexShrink={0}
      bg="surface"
      borderRight={{ md: '1px solid' }}
      borderTop={{ base: '1px solid', md: 'none' }}
      borderColor={{ base: 'line', md: 'line' }}
    >
      <Box as={Link} to="/" display={{ base: 'none', md: 'block' }} mb={4} aria-label="StreamX home">
        <Image src="/logo.svg" alt="" boxSize={9} />
      </Box>
      <RailButton label="Chats" icon={<FaCommentAlt />} as={Link} to="/chat" badge={unread} {...active('/chat')} />
      <RailButton label="Settings" icon={<FaCog />} as={Link} to="/settings" {...active('/settings')} />
      <Box flex={{ md: 1 }} />
      <RailButton label="Log out" icon={<FaSignOutAlt />} onClick={onLogout} />
    </Flex>
  );
}

export default function AppLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const toast = useToast({ position: 'top', duration: 5000, isClosable: true });
  const peer = pathname === '/chat' ? params.get('with') || '' : '';
  const [username, setUsername] = useState('');
  const [loadError, setLoadError] = useState('');

  const signedOut = useCallback(() => {
    signedIn.clear();
    navigate('/login', { replace: true });
  }, [navigate]);
  const openChat = useCallback(name => navigate(`/chat?with=${encodeURIComponent(name)}`), [navigate]);

  const loadUser = useCallback(() => {
    setLoadError('');
    api.get('/me').then(
      me => {
        signedIn.set(me.username);
        setUsername(me.username);
      },
      e => (e.status === 401 ? signedOut() : setLoadError(e.message))
    );
  }, [signedOut]);
  useEffect(loadUser, [loadUser]);

  const chat = useChat(username, peer, { onSignedOut: signedOut, onOpen: openChat });
  const { error, clearError } = chat;
  useEffect(() => {
    if (!error) return;
    toast({ status: 'error', description: error });
    clearError();
  }, [error, clearError, toast]);

  const waiting = Object.values(chat.unread).filter(Boolean).length;
  useEffect(() => {
    document.title = waiting ? `(${waiting}) StreamX` : 'StreamX';
    return () => {
      document.title = 'StreamX';
    };
  }, [waiting]);

  const logout = async () => {
    try {
      await api.post('/logout');
      signedOut();
    } catch (e) {
      toast({ status: 'error', description: e.message });
    }
  };

  if (!username) {
    return (
      <Center h="100dvh">
        {loadError ? (
          <Stack align="center" spacing={4}>
            <Text>{loadError}</Text>
            <Button variant="quiet" onClick={loadUser}>Try again</Button>
          </Stack>
        ) : (
          <Spinner color="accent" />
        )}
      </Center>
    );
  }

  return (
    <Flex h="100dvh" direction="column">
      {chat.keysReplaced && (
        <Alert status="warning" fontSize="sm">
          <AlertIcon />
          <Text flex={1}>
            This browser didn't have your keys, so new ones were made. Older messages stay locked until you
            restore a key backup.
          </Text>
          <Button as={Link} to="/settings" size="sm" variant="quiet" mx={3} flexShrink={0}>Restore keys</Button>
          <CloseButton onClick={chat.dismissKeysReplaced} />
        </Alert>
      )}
      <Flex flex={1} minH={0} direction={{ base: 'column', md: 'row' }}>
        <Rail unread={waiting} hiddenOnMobile={Boolean(peer)} onLogout={logout} />
        <Outlet context={{ chat, username, peer, openChat, logout }} />
      </Flex>
    </Flex>
  );
}
