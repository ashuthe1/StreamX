import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert, AlertIcon, Box, Button, Flex, FormControl, FormHelperText, FormLabel, Heading, IconButton,
  Input, InputGroup, InputRightElement, Stack, Text,
} from '@chakra-ui/react';
import { ViewIcon, ViewOffIcon } from '@chakra-ui/icons';
import Brand from '../components/Brand';
import Lattice from '../components/Lattice';
import { api } from '../lib/api';
import { signedIn } from '../lib/prefs';

const COPY = {
  login: {
    title: 'Welcome back',
    submit: 'Log in',
    endpoint: '/login',
    other: ['New to StreamX?', '/register', 'Create an account'],
  },
  register: {
    title: 'Create your account',
    submit: 'Create account',
    endpoint: '/register',
    other: ['Already have an account?', '/login', 'Log in'],
  },
};

export default function Auth({ mode }) {
  const copy = COPY[mode];
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const change = event => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setError('');
  };

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post(copy.endpoint, form);
      signedIn.set(form.username);
      navigate('/chat', { replace: true });
    } catch (e) {
      setError(e.message[0].toUpperCase() + e.message.slice(1));
      setBusy(false);
    }
  };

  return (
    <Flex minH="100dvh" direction="column" px={5} position="relative" overflow="hidden">
      <Lattice position="absolute" inset={0} w="full" h="full" opacity={0.6} />
      <Box position="relative" py={5} maxW="6xl" w="full" mx="auto"><Brand /></Box>
      <Flex position="relative" flex={1} align="center" justify="center" pb={20}>
        <Stack as="form" onSubmit={submit} spacing={6} w="full" maxW="440px" bg="surface" border="1px solid" borderColor="line"
          borderRadius="3xl" p={{ base: 6, sm: 8 }} boxShadow="2xl">
          <Box>
            <Heading as="h1" size="lg">{copy.title}</Heading>
            <Text color="muted" mt={2}>
              {copy.other[0]}{' '}
              <Text as={Link} to={copy.other[1]} color="accent" fontWeight={600}>{copy.other[2]}</Text>
            </Text>
          </Box>
          {error && (
            <Alert status="error" borderRadius="lg" fontSize="sm"><AlertIcon />{error}</Alert>
          )}
          <FormControl isRequired>
            <FormLabel requiredIndicator={null}>Username</FormLabel>
            <Input name="username" size="lg" autoComplete="username" autoCapitalize="none" autoFocus
              minLength={2} maxLength={32} value={form.username} onChange={change} />
          </FormControl>
          <FormControl isRequired>
            <FormLabel requiredIndicator={null}>Password</FormLabel>
            <InputGroup size="lg">
              <Input name="password" type={visible ? 'text' : 'password'} value={form.password} onChange={change}
                autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 6 : undefined} />
              <InputRightElement>
                <IconButton size="sm" variant="icon"
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  icon={visible ? <ViewOffIcon /> : <ViewIcon />} onClick={() => setVisible(!visible)} />
              </InputRightElement>
            </InputGroup>
            {isRegister && <FormHelperText color="muted">At least 6 characters</FormHelperText>}
          </FormControl>
          <Button type="submit" variant="primary" size="lg" isLoading={busy}>{copy.submit}</Button>
        </Stack>
      </Flex>
    </Flex>
  );
}
