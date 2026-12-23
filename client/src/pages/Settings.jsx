import React, { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertDialog, AlertDialogBody, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogOverlay, Box,
  Button, ButtonGroup, Flex, FormControl, FormErrorMessage, FormLabel, Heading, HStack, Input, Stack, Switch, Text,
  useColorMode, useDisclosure, useToast,
} from '@chakra-ui/react';
import UserAvatar from '../components/UserAvatar';
import { fingerprint, generateKeys } from '../lib/crypto';
import { exportKeys, readKeyFile, replaceKeys } from '../lib/keys';
import { usePrefs } from '../lib/prefs';

function Section({ title, children }) {
  return (
    <Box as="section">
      <Heading as="h2" fontSize="lg" mb={3}>{title}</Heading>
      <Box bg="surface" border="1px solid" borderColor="line" borderRadius="2xl" px={{ base: 4, md: 6 }}>{children}</Box>
    </Box>
  );
}

function Row({ title, text, children, htmlFor }) {
  return (
    <Flex py={5} gap={{ base: 3, sm: 8 }} align={{ sm: 'center' }} direction={{ base: 'column', sm: 'row' }}
      borderTop="1px solid" borderColor="line" _first={{ borderTop: 0 }}>
      <Box flex={1} minW={0}>
        <Text as={htmlFor ? 'label' : 'p'} htmlFor={htmlFor} fontWeight={600}>{title}</Text>
        {text && <Text color="muted" fontSize="sm" mt={1} lineHeight={1.6} maxW="56ch">{text}</Text>}
      </Box>
      <Box flexShrink={0}>{children}</Box>
    </Flex>
  );
}

function PasswordForm({ api, onDone }) {
  const [form, setForm] = useState({ current_password: '', new_password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = event => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setError('');
  };
  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.put('/password', form);
      onDone();
    } catch (e) {
      setError(e.message[0].toUpperCase() + e.message.slice(1));
      setBusy(false);
    }
  };

  return (
    <Stack as="form" onSubmit={submit} spacing={4} pb={6} maxW="360px">
      <FormControl isRequired>
        <FormLabel requiredIndicator={null}>Current password</FormLabel>
        <Input name="current_password" type="password" autoComplete="current-password" autoFocus
          value={form.current_password} onChange={change} />
      </FormControl>
      <FormControl isRequired isInvalid={Boolean(error)}>
        <FormLabel requiredIndicator={null}>New password</FormLabel>
        <Input name="new_password" type="password" autoComplete="new-password" minLength={6} value={form.new_password}
          onChange={change} />
        <FormErrorMessage>{error}</FormErrorMessage>
      </FormControl>
      <Text color="muted" fontSize="sm">Other devices stay signed in for up to 24 hours.</Text>
      <Button type="submit" variant="primary" alignSelf="flex-start" isLoading={busy}>Save password</Button>
    </Stack>
  );
}

export default function Settings() {
  const { chat, username, logout } = useOutletContext();
  const { session } = chat;
  const toast = useToast({ position: 'top', duration: 4000, isClosable: true });
  const { colorMode, setColorMode } = useColorMode();
  const [prefs, setPrefs] = usePrefs();
  const password = useDisclosure();
  const confirm = useDisclosure();
  const cancel = useRef(null);
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const [print, setPrint] = useState('');
  const keys = session && session.keys;

  useEffect(() => {
    if (keys) fingerprint(keys.publicKey).then(setPrint);
  }, [keys, chat.status]);

  const applyKeys = async (load, done) => {
    setBusy(true);
    try {
      const next = await load();
      await replaceKeys(session.api, username, next);
      session.keys = next;
      chat.reloadHistory();
      setPrint(await fingerprint(next.publicKey));
      toast({ status: 'success', description: done });
    } catch (e) {
      toast({ status: 'error', description: e.message });
    } finally {
      setBusy(false);
    }
  };

  const toggleNotifications = async event => {
    if (!event.target.checked) {
      setPrefs({ notifications: false });
      return;
    }
    const permission = 'Notification' in window ? await Notification.requestPermission() : 'denied';
    if (permission === 'granted') setPrefs({ notifications: true });
    else toast({ status: 'warning', description: 'Your browser is blocking notifications for this site. Allow them there first.' });
  };

  return (
    <Box as="main" flex={1} overflowY="auto" minH={0}>
      <Stack maxW="760px" mx="auto" px={{ base: 4, md: 8 }} py={{ base: 6, md: 10 }} spacing={9}>
        <Heading as="h1" size="lg">Settings</Heading>

        <Section title="Account">
          <Flex py={5} align="center" gap={4}>
            <UserAvatar name={username} online={chat.status === 'online'} size={14} />
            <Box flex={1} minW={0}>
              <Text fontWeight={700} fontSize="lg" noOfLines={1}>{username}</Text>
              <Text color="muted" fontSize="sm">{chat.status === 'online' ? 'Connected' : 'Reconnecting…'}</Text>
            </Box>
            <Button variant="quiet" onClick={logout}>Log out</Button>
          </Flex>
          <Row title="Password">
            <Button variant="quiet" onClick={password.onToggle}>{password.isOpen ? 'Cancel' : 'Change password'}</Button>
          </Row>
          {password.isOpen && (
            <PasswordForm api={session.api} onDone={() => {
              password.onClose();
              toast({ status: 'success', description: 'Password changed' });
            }} />
          )}
        </Section>

        <Section title="Encryption keys">
          <Row title="Back up your keys"
            text="Your private key exists only in this browser. Without a backup, clearing site data locks your past messages for good. Anyone who has the file can read them, so store it safely.">
            <Button variant="primary" isDisabled={!keys} onClick={() => exportKeys(username, keys)}>Download backup</Button>
          </Row>
          <Row title="Restore from a backup" text="Bring your keys over from another browser to read older messages here.">
            <input ref={picker} type="file" accept="application/json" hidden onChange={e => {
              const [file] = e.target.files;
              e.target.value = '';
              if (file) applyKeys(() => readKeyFile(file), 'Keys restored');
            }} />
            <Button variant="quiet" isDisabled={!keys} isLoading={busy} onClick={() => picker.current.click()}>Choose file</Button>
          </Row>
          <Row title="Your key fingerprint" text={(
            <Text as="span" fontFamily="mono" fontSize="sm" color="strong">{print || '…'}</Text>
          )}>
            <Button variant="quiet" color="danger" isDisabled={!keys} onClick={confirm.onOpen}>Replace keys</Button>
          </Row>
        </Section>

        <Section title="Preferences">
          <Row title="Theme">
            <ButtonGroup isAttached size="sm">
              {['light', 'dark'].map(mode => (
                <Button key={mode} variant={colorMode === mode ? 'primary' : 'quiet'} aria-pressed={colorMode === mode}
                  textTransform="capitalize" onClick={() => setColorMode(mode)}>
                  {mode}
                </Button>
              ))}
            </ButtonGroup>
          </Row>
          <Row title="Desktop notifications" htmlFor="notifications" text="Shows who wrote, never what they wrote.">
            <Switch id="notifications" isChecked={prefs.notifications} onChange={toggleNotifications} />
          </Row>
          <Row title="Message sound" htmlFor="sound" text="Plays when a message arrives in a chat you don't have open.">
            <Switch id="sound" isChecked={prefs.sound} onChange={e => setPrefs({ sound: e.target.checked })} />
          </Row>
          <Row title="Send with Enter" htmlFor="enter"
            text={prefs.enterSends ? 'Shift + Enter adds a new line.' : 'Enter adds a new line. Ctrl or Cmd + Enter sends.'}>
            <Switch id="enter" isChecked={prefs.enterSends} onChange={e => setPrefs({ enterSends: e.target.checked })} />
          </Row>
        </Section>
      </Stack>

      <AlertDialog isOpen={confirm.isOpen} onClose={confirm.onClose} leastDestructiveRef={cancel} isCentered>
        <AlertDialogOverlay>
          <AlertDialogContent mx={4}>
            <AlertDialogHeader>Replace your keys?</AlertDialogHeader>
            <AlertDialogBody color="muted">
              Do this if someone may have copied your private key. Every message you have now becomes unreadable
              unless you've downloaded a backup.
            </AlertDialogBody>
            <AlertDialogFooter as={HStack} spacing={3}>
              <Button ref={cancel} variant="quiet" onClick={confirm.onClose}>Cancel</Button>
              <Button colorScheme="red" onClick={() => {
                confirm.onClose();
                applyKeys(generateKeys, 'Keys replaced');
              }}>
                Replace keys
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
}
