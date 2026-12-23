import React, { useRef, useState } from 'react';
import {
  AlertDialog, AlertDialogBody, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogOverlay,
  Box, Button, Divider, Drawer, DrawerBody, DrawerCloseButton, DrawerContent, DrawerHeader, DrawerOverlay,
  Heading, Stack, Text, useDisclosure, useToast,
} from '@chakra-ui/react';
import { generateKeys, toBase64 } from '../lib/crypto';
import { exportKeys, readKeyFile, replaceKeys } from '../lib/keys';

function Section({ title, text, children }) {
  return (
    <Box>
      <Heading as="h3" fontSize="md" mb={1}>{title}</Heading>
      <Text color="muted" fontSize="sm" mb={3} lineHeight={1.6}>{text}</Text>
      {children}
    </Box>
  );
}

export default function SettingsDrawer({ isOpen, onClose, session, onKeysChanged }) {
  const toast = useToast({ position: 'top', duration: 4000, isClosable: true });
  const confirm = useDisclosure();
  const cancel = useRef(null);
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const keys = session && session.keys;

  const apply = async (load, done) => {
    setBusy(true);
    try {
      const next = await load();
      await replaceKeys(session.api, session.username, next);
      session.keys = next;
      onKeysChanged();
      toast({ status: 'success', description: done });
    } catch (e) {
      toast({ status: 'error', description: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Drawer isOpen={isOpen} onClose={onClose} size="sm">
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader>Settings</DrawerHeader>
          <DrawerBody pb={8}>
            <Stack spacing={7} divider={<Divider borderColor="line" />}>
              <Section title="Back up your keys"
                text="Your private key exists only in this browser. Without a backup, clearing site data locks your past messages for good. Anyone with the file can read them, so store it safely.">
                <Button variant="primary" isDisabled={!keys} onClick={() => exportKeys(session.username, keys)}>
                  Download backup
                </Button>
              </Section>
              <Section title="Restore from a backup" text="Use the keys from another browser to read your older messages here.">
                <input ref={picker} type="file" accept="application/json" hidden onChange={e => {
                  const [file] = e.target.files;
                  e.target.value = '';
                  if (file) apply(() => readKeyFile(file), 'Keys restored');
                }} />
                <Button variant="quiet" isDisabled={!keys} isLoading={busy} onClick={() => picker.current.click()}>
                  Choose backup file
                </Button>
              </Section>
              <Section title="Replace your keys" text="Do this if someone may have copied your private key.">
                <Button variant="quiet" color="red.300" isDisabled={!keys} onClick={confirm.onOpen}>Replace keys</Button>
              </Section>
              {keys && (
                <Section title="Public key" text="Others encrypt with this key when they message you. It's safe to share.">
                  <Text fontFamily="mono" fontSize="xs" color="muted" wordBreak="break-all" noOfLines={4}>
                    {toBase64(keys.publicKey)}
                  </Text>
                </Section>
              )}
            </Stack>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
      <AlertDialog isOpen={confirm.isOpen} onClose={confirm.onClose} leastDestructiveRef={cancel} isCentered>
        <AlertDialogOverlay>
          <AlertDialogContent bg="surface" mx={4}>
            <AlertDialogHeader>Replace your keys?</AlertDialogHeader>
            <AlertDialogBody color="muted">
              Every message you have now becomes unreadable unless you've downloaded a backup.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={cancel} variant="quiet" onClick={confirm.onClose}>Cancel</Button>
              <Button colorScheme="red" onClick={() => {
                confirm.onClose();
                apply(generateKeys, 'Keys replaced');
              }}>
                Replace keys
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </>
  );
}
