import React from 'react';
import { Flex } from '@chakra-ui/react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import Conversation from '../components/Conversation';
import Sidebar from '../components/Sidebar';

export default function Chat() {
  const navigate = useNavigate();
  const { chat, username, peer, openChat } = useOutletContext();
  return (
    <Flex flex={1} minH={0} minW={0}>
      <Sidebar username={username} status={chat.status} people={chat.people} unread={chat.unread} peer={peer}
        onSelect={openChat} />
      <Conversation
        key={peer}
        chat={chat}
        username={username}
        peer={peer}
        contact={chat.people && chat.people.find(c => c.username === peer)}
        onSelect={openChat}
        onBack={() => navigate('/chat')}
      />
    </Flex>
  );
}
