import React from 'react';
import { Box, Center } from '@chakra-ui/react';
import { FaRobot } from 'react-icons/fa';
import { BOT } from '../lib/session';

const TONES = ['#d9c7a3', '#b9c0c9', '#cfa58c', '#a9b8a7', '#c3b1c9', '#9fb3c4', '#d8b48a'];

function tone(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 37 + char.codePointAt(0)) % 9973;
  return TONES[hash % TONES.length];
}

export default function UserAvatar({ name, online, size = 10, ring = 'surface' }) {
  const isBot = name === BOT;
  return (
    <Box position="relative" flexShrink={0} aria-hidden>
      <Center
        boxSize={size}
        borderRadius="full"
        bg={isBot ? 'accent' : tone(name)}
        color={isBot ? 'onAccent' : '#14120e'}
        fontWeight={700}
        fontSize="sm"
      >
        {isBot ? <FaRobot size={18} /> : (name.match(/[\p{L}\p{N}]/gu) || ['?']).slice(0, 2).join('').toUpperCase()}
      </Center>
      {online && (
        <Box
          position="absolute"
          right={0}
          bottom={0}
          boxSize={3}
          borderRadius="full"
          bg="accent"
          border="2px solid"
          borderColor={ring}
        />
      )}
    </Box>
  );
}
