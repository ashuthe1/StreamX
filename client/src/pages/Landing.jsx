import React from 'react';
import { Link } from 'react-router-dom';
import { Box, Button, Container, Flex, Heading, HStack, SimpleGrid, Stack, Text } from '@chakra-ui/react';
import { FaLock } from 'react-icons/fa';
import Brand from '../components/Brand';

const FEATURES = [
  ['Encrypted before it leaves', 'Messages are sealed in your browser with ML-KEM-768 and AES-GCM. The server only relays ciphertext.'],
  ['Files get the same treatment', 'Each file has its own key, which travels inside the encrypted message. Even the file name stays private.'],
  ['Nothing gets lost', "Kafka holds every message until it's stored, so people who are offline catch up when they return."],
  ['An assistant when you want one', 'Ask ChatBot about the weather, the news or anything else. Those chats are not end-to-end encrypted.'],
];

function Bubble({ mine, sealed, children }) {
  return (
    <Box
      alignSelf={mine ? 'flex-end' : 'flex-start'}
      bg={mine ? (sealed ? 'brand.900' : 'brand.700') : 'raised'}
      px={4}
      py={2.5}
      maxW="85%"
      borderRadius="2xl"
      borderBottomRightRadius={mine ? 'md' : '2xl'}
      borderBottomLeftRadius={mine ? '2xl' : 'md'}
      fontFamily={sealed ? 'mono' : 'body'}
      fontSize={sealed ? 'xs' : 'sm'}
      color={sealed ? 'muted' : 'strong'}
      overflowWrap="anywhere"
    >
      {children}
    </Box>
  );
}

function Preview() {
  return (
    <Stack spacing={0} bg="surface" border="1px solid" borderColor="line" borderRadius="2xl" overflow="hidden">
      <Stack p={6} spacing={3}>
        <Text fontSize="sm" color="muted">What you see</Text>
        <Bubble>Are we still on for Friday?</Bubble>
        <Bubble mine>Yes, 7pm. I booked the corner table.</Bubble>
      </Stack>
      <Stack p={6} spacing={3} bg="ink.900" borderTop="1px solid" borderColor="line">
        <Text fontSize="sm" color="muted">What the server sees</Text>
        <Bubble sealed>q7Zt0Vw1nB4xYh/8KfLr2mCJ5sEoPd3uGkA9TiQe</Bubble>
        <Bubble mine sealed>Xc6RzN1vHy0/uWb8MjSg4aFpD7tKqLe2oIiV9rBwZ5sJm3</Bubble>
      </Stack>
    </Stack>
  );
}

export default function Landing() {
  return (
    <Box minH="100dvh">
      <Container maxW="6xl" px={{ base: 5, md: 8 }}>
        <Flex as="header" py={5} justify="space-between" align="center">
          <Brand />
          <HStack>
            <Button as={Link} to="/login" variant="ghost" color="strong" _hover={{ bg: 'raised' }}>
              Log in
            </Button>
            <Button as={Link} to="/register" variant="primary" display={{ base: 'none', sm: 'inline-flex' }}>
              Sign up
            </Button>
          </HStack>
        </Flex>

        <SimpleGrid as="main" columns={{ base: 1, lg: 2 }} spacing={{ base: 12, lg: 20 }} alignItems="center" py={{ base: 12, md: 24 }}>
          <Stack spacing={6}>
            <Heading as="h1" fontSize={{ base: '4xl', md: '6xl' }} lineHeight={1.08} sx={{ textWrap: 'balance' }}>
              Chat that stays between you
            </Heading>
            <Text fontSize="lg" color="muted" maxW="46ch" lineHeight={1.65}>
              StreamX encrypts every conversation in your browser, using cryptography built to
              hold up against quantum computers.
            </Text>
            <HStack spacing={3} pt={2}>
              <Button as={Link} to="/register" variant="primary" size="lg">Create an account</Button>
              <Button as={Link} to="/login" variant="quiet" size="lg">Log in</Button>
            </HStack>
          </Stack>
          <Preview />
        </SimpleGrid>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacingX={16} spacingY={10} py={{ base: 12, md: 20 }} borderTop="1px solid" borderColor="line">
          {FEATURES.map(([title, text]) => (
            <Box key={title}>
              <Heading as="h2" fontSize="xl" mb={2}>{title}</Heading>
              <Text color="muted" lineHeight={1.65} maxW="52ch">{text}</Text>
            </Box>
          ))}
        </SimpleGrid>

        <Flex as="footer" py={8} borderTop="1px solid" borderColor="line" justify="space-between" color="muted" fontSize="sm" gap={4} wrap="wrap">
          <HStack><FaLock size={12} /><Text>End-to-end encrypted with ML-KEM (Kyber)</Text></HStack>
          <HStack spacing={5}>
            <Text as={Link} to="/console" _hover={{ color: 'strong' }}>Live console</Text>
            <Text as="a" href="mailto:ashutoshgautam.work@gmail.com" _hover={{ color: 'strong' }}>Contact</Text>
          </HStack>
        </Flex>
      </Container>
    </Box>
  );
}
