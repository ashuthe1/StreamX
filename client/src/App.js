import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Center, ChakraProvider, Spinner } from '@chakra-ui/react';
import theme from './theme';
import Landing from './pages/Landing';
import Auth from './pages/Auth';

const Chat = lazy(() => import('./pages/Chat'));
const Console = lazy(() => import('./console/Console'));

const loading = (
  <Center h="100dvh">
    <Spinner color="accent" />
  </Center>
);

export default function App() {
  return (
    <ChakraProvider theme={theme}>
      <BrowserRouter>
        <Suspense fallback={loading}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Auth key="login" mode="login" />} />
            <Route path="/register" element={<Auth key="register" mode="register" />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/console" element={<Console />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ChakraProvider>
  );
}
