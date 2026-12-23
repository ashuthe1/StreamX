import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Box, Button, Center, Container, Flex, Grid, Heading, HStack, IconButton, Input, SimpleGrid, Stack, Text, useColorMode,
} from '@chakra-ui/react';
import { DownloadIcon, MoonIcon, SunIcon } from '@chakra-ui/icons';
import { FaCheck, FaKey } from 'react-icons/fa';
import Brand from '../components/Brand';
import Lattice from '../components/Lattice';
import UserAvatar from '../components/UserAvatar';
import { signedIn } from '../lib/prefs';
import { BOT } from '../lib/session';

const STEPS = [
  ['Sealed', 'Your browser encrypts the message with the other person’s public key.'],
  ['Queued', 'Kafka holds it until it’s stored, even if a server restarts.'],
  ['Relayed', 'Redis passes it to whichever server they’re connected to.'],
  ['Opened', 'Their browser unlocks it with a private key that never left it.'],
];

function useSealed(text) {
  const [sealed, setSealed] = useState(null);
  const [failed, setFailed] = useState(false);
  const [keys, setKeys] = useState(null);
  useEffect(() => {
    let stale = false;
    import('../lib/crypto').then(m => m.generateKeys()).then(k => !stale && setKeys(k), () => !stale && setFailed(true));
    return () => {
      stale = true;
    };
  }, []);
  useEffect(() => {
    if (!keys) return undefined;
    let stale = false;
    import('../lib/crypto')
      .then(m => m.encryptFor(keys.publicKey, text))
      .then(result => !stale && setSealed(result), () => !stale && setFailed(true));
    return () => {
      stale = true;
    };
  }, [keys, text]);
  return { sealed, failed };
}

function Demo() {
  const [text, setText] = useState('Yes, see you at 7!');
  const { sealed, failed } = useSealed(text);
  return (
    <Box bg="surface" border="1px solid" borderColor="line" borderRadius="3xl" overflow="hidden" boxShadow="xl">
      <Stack p={{ base: 5, md: 7 }} spacing={4}>
        <HStack spacing={3}>
          <UserAvatar name="Misa" online />
          <Box>
            <Text fontWeight={700}>Misa</Text>
            <Text fontSize="sm" color="muted">Online</Text>
          </Box>
        </HStack>
        <Bubble>Are we still on tonight?</Bubble>
        <Box alignSelf="flex-end" bg="bubble" color="onBubble" px={4} py={2.5} maxW="85%" borderRadius="2xl"
          borderBottomRightRadius="md" overflowWrap="anywhere" minH="44px">
          {text || ' '}
        </Box>
        <Input id="demo" aria-label="Reply to Misa as Ashutosh" placeholder="Reply to Misa" size="lg" value={text} maxLength={120} autoComplete="off" onChange={e => setText(e.target.value)} />
      </Stack>
      <Box p={{ base: 5, md: 7 }} bg="tint" borderTop="1px solid" borderColor="line">
        <Text fontWeight={600} mb={3}>What our server gets from Ashutosh</Text>
        <Text fontFamily="mono" fontSize="sm" color="accent" wordBreak="break-all" minH="84px" noOfLines={4} aria-live="off">
          {failed ? 'Encryption needs a secure page. Open this site over HTTPS.' : sealed ? sealed.encrypted_message + sealed.encapsulated_key : 'Making a key pair…'}
        </Text>
        <Text fontSize="sm" color="muted" mt={3}>Encrypted here in your browser just now. Nothing was sent.</Text>
      </Box>
    </Box>
  );
}

function Split({ title, text, flip, children }) {
  return (
    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={{ base: 8, md: 16 }} alignItems="center">
      <Box order={{ md: flip ? 2 : 0 }}>
        <Heading as="h2" fontSize={{ base: '2xl', md: '3xl' }} mb={4} sx={{ textWrap: 'balance' }}>{title}</Heading>
        <Text color="muted" fontSize="lg" lineHeight={1.65} maxW="46ch">{text}</Text>
      </Box>
      <Box bg="surface" border="1px solid" borderColor="line" borderRadius="3xl" p={{ base: 5, md: 8 }} aria-hidden>{children}</Box>
    </SimpleGrid>
  );
}

function Bubble({ mine, children }) {
  return (
    <Box alignSelf={mine ? 'flex-end' : 'flex-start'} bg={mine ? 'bubble' : 'raised'} color={mine ? 'onBubble' : 'strong'} px={4}
      py={2.5} maxW="85%" borderRadius="2xl" borderBottomRightRadius={mine ? 'md' : '2xl'}
      borderBottomLeftRadius={mine ? '2xl' : 'md'}>
      {children}
    </Box>
  );
}

export default function Landing() {
  const { colorMode, toggleColorMode } = useColorMode();
  const known = signedIn.get();
  return (
    <Box minH="100dvh" position="relative" overflow="hidden">
      <Lattice position="absolute" top={0} left={0} w="full" h={{ base: '620px', md: '860px' }} opacity={0.7}
        sx={{ maskImage: 'linear-gradient(#000 55%, transparent)' }} />
      <Container maxW="6xl" px={{ base: 5, md: 8 }} position="relative">
        <Flex as="header" py={5} justify="space-between" align="center">
          <Brand />
          <HStack spacing={2}>
            <IconButton variant="icon" icon={colorMode === 'dark' ? <SunIcon /> : <MoonIcon />} onClick={toggleColorMode}
              aria-label={colorMode === 'dark' ? 'Use light theme' : 'Use dark theme'} />
            {known ? (
              <Button as={Link} to="/chat" variant="primary">Open chats</Button>
            ) : (
              <>
                <Button as={Link} to="/login" variant="icon" color="strong">Log in</Button>
                <Button as={Link} to="/register" variant="primary" display={{ base: 'none', sm: 'inline-flex' }}>Sign up</Button>
              </>
            )}
          </HStack>
        </Flex>

        <Grid as="main" templateColumns={{ base: '1fr', lg: '1.05fr 1fr' }} gap={{ base: 12, lg: 20 }} alignItems="center"
          py={{ base: 10, md: 20 }}>
          <Stack spacing={6}>
            <Heading as="h1" fontSize={{ base: '4xl', md: '6xl' }} lineHeight={1.06} letterSpacing="-0.035em"
              sx={{ textWrap: 'balance' }}>
              Private chat, even from us
            </Heading>
            <Text fontSize={{ base: 'lg', md: 'xl' }} color="muted" maxW="42ch" lineHeight={1.6}>
              StreamX locks every conversation in your browser with encryption designed to withstand quantum computers.
            </Text>
            <HStack spacing={3} pt={2}>
              <Button as={Link} to={known ? '/chat' : '/register'} variant="primary" size="lg">
                {known ? 'Open your chats' : 'Create an account'}
              </Button>
              {!known && <Button as={Link} to="/login" variant="quiet" size="lg">Log in</Button>}
            </HStack>
          </Stack>
          <Demo />
        </Grid>

        <Box as="section" py={{ base: 14, md: 24 }}>
          <Heading as="h2" fontSize={{ base: '2xl', md: '3xl' }} mb={{ base: 8, md: 12 }}>From your screen to theirs</Heading>
          <Grid as="ol" listStyleType="none" templateColumns={{ base: '1fr', md: 'repeat(4, 1fr)' }} gap={{ base: 0, md: 6 }}>
            {STEPS.map(([title, text], i) => (
              <Flex as="li" key={title} direction={{ base: 'row', md: 'column' }} gap={{ base: 5, md: 0 }}>
                <Flex direction={{ base: 'column', md: 'row' }} align="center" mb={{ md: 5 }}>
                  <Center boxSize={10} borderRadius="full" bg="tint" color="accent" fontWeight={700} flexShrink={0}>{i + 1}</Center>
                  {i < STEPS.length - 1 && (
                    <Box flex={1} bg="line" w={{ base: '2px', md: 'auto' }} h={{ base: 'auto', md: '2px' }} minH={{ base: 6, md: 0 }}
                      ml={{ md: 4 }} />
                  )}
                </Flex>
                <Box pb={{ base: 8, md: 0 }}>
                  <Text fontWeight={700} fontSize="lg" mb={1.5}>{title}</Text>
                  <Text color="muted" lineHeight={1.6}>{text}</Text>
                </Box>
              </Flex>
            ))}
          </Grid>
        </Box>

        <Stack as="section" spacing={{ base: 16, md: 28 }} py={{ base: 10, md: 16 }}>
          <Split title="Files are locked too"
            text="Every photo and document gets its own key, tucked inside the encrypted message. We store a scrambled blob and can't even see the file name.">
            <Stack spacing={2}>
              <Bubble>Can you send the contract?</Bubble>
              <Bubble mine>
                <HStack spacing={3}>
                  <Center boxSize={10} borderRadius="lg" bg="onBubbleMuted" color="bubble"><DownloadIcon /></Center>
                  <Box>
                    <Text fontWeight={600} fontSize="sm">contract-signed.pdf</Text>
                    <Text fontSize="xs" opacity={0.8}>1.4 MB</Text>
                  </Box>
                </HStack>
              </Bubble>
              <Bubble>Got it, thanks!</Bubble>
            </Stack>
          </Split>
          <Split flip title="You hold the only key"
            text="Your private key is made in your browser and stays there. Download a backup and you can move to a new device with your history intact.">
            <HStack spacing={4} mb={5}>
              <Center boxSize={12} borderRadius="xl" bg="tint" color="accent"><FaKey size={18} /></Center>
              <Box>
                <Text fontWeight={600}>Your key fingerprint</Text>
                <Text fontFamily="mono" fontSize="sm" color="muted">9f3a 71c2 e80b 54d6</Text>
              </Box>
            </HStack>
            {['Created in this browser', 'Never uploaded', 'Backed up by you'].map(line => (
              <HStack key={line} py={1.5} spacing={3}>
                <Box color="accent"><FaCheck size={12} /></Box>
                <Text>{line}</Text>
              </HStack>
            ))}
          </Split>
          <Split title="Jarvis, when you want an assistant"
            text="Jarvis can check the weather, catch you up on the news or answer a question. It has to read what you ask, so that one chat isn't end-to-end encrypted.">
            <Stack spacing={3}>
              <Bubble mine>Do I need an umbrella in London?</Bubble>
              <HStack align="flex-end" spacing={3}>
                <UserAvatar name={BOT} size={8} />
                <Bubble>Yes. Light rain is expected through the afternoon, around 11°C.</Bubble>
              </HStack>
            </Stack>
          </Split>
        </Stack>

        <Flex as="section" my={{ base: 12, md: 20 }} p={{ base: 8, md: 14 }} borderRadius="3xl" bg="tint" align={{ md: 'center' }}
          justify="space-between" gap={6} direction={{ base: 'column', md: 'row' }}>
          <Heading as="h2" fontSize={{ base: '2xl', md: '3xl' }}>Say something only they can read</Heading>
          <Button as={Link} to={known ? '/chat' : '/register'} variant="primary" size="lg" alignSelf={{ base: 'flex-start', md: 'center' }}>
            {known ? 'Open chats' : 'Sign up'}
          </Button>
        </Flex>

        <Flex as="footer" py={8} borderTop="1px solid" borderColor="line" justify="space-between" color="muted" fontSize="sm"
          gap={4} wrap="wrap">
          <Text>Encrypted with ML-KEM-768 (Kyber) and AES-256-GCM</Text>
          <HStack spacing={6}>
            <Text as={Link} to="/console" _hover={{ color: 'strong' }}>Live console</Text>
            <Text as="a" href="https://github.com/ashuthe1/StreamX" _hover={{ color: 'strong' }}>Source code</Text>
            <Text as="a" href="mailto:ashutoshgautam.work@gmail.com" _hover={{ color: 'strong' }}>Contact</Text>
          </HStack>
        </Flex>
      </Container>
    </Box>
  );
}
