import '@testing-library/jest-dom';
import { webcrypto } from 'crypto';
import { TextDecoder, TextEncoder } from 'util';

Object.defineProperty(global, 'crypto', { value: webcrypto, configurable: true });
Object.assign(global, { TextEncoder, TextDecoder });
