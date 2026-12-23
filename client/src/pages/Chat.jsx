import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert, AlertIcon, Button, Center, CloseButton, Flex, Spinner, Stack, Text, useDisclosure, useToast,
} from '@chakra-ui/react';
import Conversation from '../components/Conversation';
import SettingsDrawer from '../components/SettingsDrawer';
import Sidebar from '../components/Sidebar';
import { api } from '../lib/api';
import { useChat } from '../lib/useChat';

export default function Chat() {
  const navigate = useNavigate();
  const toast = useToast({ position: 'top', duration: 5000, isClosable: true });
  const [params, setParams] = useSearchParams();
  const peer = params.get('with') || '';
  const [username, setUsername] = useState('');
  const [loadError, setLoadError] = useState('');
  const settings = useDisclosure();

  const signedOut = useCallback(() => navigate('/login', { replace: true }), [navigate]);
  const loadUser = useCallback(() => {
    setLoadError('');
    api.get('/me').then(
      me => setUsername(me.username),
      e => (e.status === 401 ? signedOut() : setLoadError(e.message))
    );
  }, [signedOut]);
  useEffect(loadUser, [loadUser]);

  const chat = useChat(username, peer, signedOut);
  const { error, clearError } = chat;
  useEffect(() => {
    if (!error) return;
    toast({ status: 'error', description: error });
    clearError();
  }, [error, clearError, toast]);

  const logout = async () => {
    try {
      await api.post('/logout');
      navigate('/login', { replace: true });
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
            This browser didn't have your keys, so new ones were made. Older messages stay locked
            until you restore a key backup in Settings.
          </Text>
          <Button size="sm" variant="quiet" mx={3} onClick={settings.onOpen}>Open settings</Button>
          <CloseButton onClick={chat.dismissKeysReplaced} />
        </Alert>
      )}
      <Flex flex={1} minH={0}>
        <Sidebar
          username={username}
          status={chat.status}
          contacts={chat.contacts}
          activities={chat.activities}
          unread={chat.unread}
          peer={peer}
          onSelect={name => setParams({ with: name })}
          onSettings={settings.onOpen}
          onLogout={logout}
        />
        <Conversation
          key={peer}
          chat={chat}
          username={username}
          peer={peer}
          contact={chat.contacts.find(c => c.username === peer)}
          onBack={() => setParams({})}
        />
      </Flex>
      <SettingsDrawer
        isOpen={settings.isOpen}
        onClose={settings.onClose}
        session={chat.session}
        onKeysChanged={chat.reloadHistory}
      />
    </Flex>
  );
}
