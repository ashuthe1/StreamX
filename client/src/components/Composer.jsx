import React, { useEffect, useRef, useState } from 'react';
import { Box, HStack, IconButton, Textarea, Tooltip } from '@chakra-ui/react';
import { AttachmentIcon } from '@chakra-ui/icons';
import { FaArrowUp } from 'react-icons/fa';
import { readPrefs } from '../lib/prefs';
import { displayName } from '../lib/session';

const drafts = {};

export default function Composer({ peer, disabled, allowFiles, uploading, onText, onFiles }) {
  const [text, setText] = useState(drafts[peer] || '');
  const input = useRef(null);
  const picker = useRef(null);
  const { enterSends } = readPrefs();

  useEffect(() => {
    drafts[peer] = text;
    input.current.style.height = 'auto';
    input.current.style.height = `${Math.min(input.current.scrollHeight, 180)}px`;
  }, [text, peer]);

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onText(trimmed);
    setText('');
  };

  const onKeyDown = event => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const wantsSend = enterSends ? !event.shiftKey : event.metaKey || event.ctrlKey;
    if (!wantsSend) return;
    event.preventDefault();
    submit();
  };

  return (
    <Box px={{ base: 3, md: 6 }} pb={{ base: 3, md: 5 }} pt={2}>
      <HStack maxW="820px" mx="auto" align="flex-end" bg="surface" border="1px solid" borderColor="line" borderRadius="2xl"
        p={2} transition="border-color 0.15s" _focusWithin={{ borderColor: 'accent' }}>
        {allowFiles && (
          <>
            <input ref={picker} type="file" multiple hidden onChange={e => {
              onFiles([...e.target.files]);
              e.target.value = '';
            }} />
            <Tooltip label="Attach files">
              <IconButton aria-label="Attach files" icon={<AttachmentIcon />} variant="icon" borderRadius="xl"
                isLoading={uploading} isDisabled={disabled} onClick={() => picker.current.click()} />
            </Tooltip>
          </>
        )}
        <Textarea
          ref={input}
          variant="unstyled"
          rows={1}
          minH="40px"
          py={2}
          px={2}
          resize="none"
          autoFocus
          aria-label={`Message ${displayName(peer)}`}
          placeholder={`Message ${displayName(peer)}`}
          _placeholder={{ color: 'muted' }}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={e => {
            if (!allowFiles || !e.clipboardData.files.length) return;
            e.preventDefault();
            onFiles([...e.clipboardData.files]);
          }}
        />
        <IconButton aria-label="Send" icon={<FaArrowUp />} variant="primary" borderRadius="xl" onClick={submit}
          isDisabled={disabled || !text.trim()} />
      </HStack>
    </Box>
  );
}
