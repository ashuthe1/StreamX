/** @jest-environment node */
import { decryptFile, decryptWith, encryptFile, encryptFor, generateKeys } from './crypto';

test('only the matching private key opens a message', async () => {
  const [alice, bob] = await Promise.all([generateKeys(), generateKeys()]);
  const sealed = await encryptFor(bob.publicKey, 'héllo 👋');
  expect(await decryptWith(bob.privateKey, sealed)).toBe('héllo 👋');
  await expect(decryptWith(alice.privateKey, sealed)).rejects.toThrow();
});

test('files decrypt to the same bytes', async () => {
  const bytes = crypto.getRandomValues(new Uint8Array(40000));
  const { data, key, iv } = await encryptFile(bytes);
  expect(data).not.toEqual(bytes);
  expect(await decryptFile(data, { key, iv })).toEqual(bytes);
});
