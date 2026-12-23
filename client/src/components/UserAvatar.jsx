import React from 'react';
import { Box, Center } from '@chakra-ui/react';
import { FaRobot } from 'react-icons/fa';
import { BOT } from '../lib/session';

const TONES = ['#e8a87c', '#7fb8e6', '#d58fb6', '#a3c76d', '#e6c765', '#8fa3e8', '#6cc5bb'];

function tone(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) % 9973;
  return TONES[hash % TONES.length];
}

export default function UserAvatar({ name, online, size = 10, ring = 'surface' }) {
  const isBot = name === BOT;
  return (
    <Box position="relative" flexShrink={0} aria-hidden>
      <Center
        boxSize={size}
        borderRadius="full"
        bg={isBot ? 'brand.700' : tone(name)}
        color={isBot ? 'brand.100' : '#0d1011'}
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
