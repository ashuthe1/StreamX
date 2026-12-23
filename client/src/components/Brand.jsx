import React from 'react';
import { HStack, Image, Text } from '@chakra-ui/react';
import { Link } from 'react-router-dom';

export default function Brand() {
  return (
    <HStack as={Link} to="/" spacing={2.5} flexShrink={0}>
      <Image src="/logo.svg" alt="" boxSize={7} />
      <Text fontFamily="heading" fontWeight={700} fontSize="lg" letterSpacing="-0.02em">
        StreamX
      </Text>
    </HStack>
  );
}
