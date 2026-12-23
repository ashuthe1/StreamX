import { extendTheme } from '@chakra-ui/react';

const theme = extendTheme({
  config: { initialColorMode: 'dark', useSystemColorMode: false },
  fonts: {
    heading: `'Manrope', system-ui, sans-serif`,
    body: `'Manrope', system-ui, sans-serif`,
    mono: `'JetBrains Mono', ui-monospace, monospace`,
  },
  colors: {
    ink: { 900: '#0d1011', 800: '#131718', 700: '#1a1f21', 600: '#232a2c', 500: '#2f383b' },
    brand: {
      50: '#e3faf0', 100: '#bdf2da', 200: '#93e8c1', 300: '#66dba6', 400: '#41cb8f',
      500: '#2bb07a', 600: '#1f8a60', 700: '#1a6b4c', 800: '#16503a', 900: '#103a2b',
    },
  },
  semanticTokens: {
    colors: {
      canvas: 'ink.900',
      surface: 'ink.800',
      raised: 'ink.700',
      line: 'ink.600',
      strong: '#eef2f1',
      muted: '#98a4a3',
      accent: 'brand.400',
    },
  },
  styles: {
    global: {
      'html, body, #root': { height: '100%' },
      body: { bg: 'canvas', color: 'strong' },
      '::selection': { bg: 'brand.700' },
      '*': { scrollbarWidth: 'thin', scrollbarColor: '#2f383b transparent' },
    },
  },
  components: {
    Heading: { baseStyle: { fontWeight: 700, letterSpacing: '-0.02em' } },
    Button: {
      baseStyle: { fontWeight: 600, borderRadius: 'lg' },
      variants: {
        primary: {
          bg: 'accent',
          color: 'ink.900',
          _hover: { bg: 'brand.300', _disabled: { bg: 'accent' } },
          _active: { bg: 'brand.500' },
        },
        quiet: {
          bg: 'raised',
          color: 'strong',
          border: '1px solid',
          borderColor: 'line',
          _hover: { bg: 'ink.600' },
          _active: { bg: 'ink.500' },
        },
      },
    },
    Input: {
      variants: {
        field: {
          field: {
            bg: 'raised',
            border: '1px solid',
            borderColor: 'line',
            borderRadius: 'lg',
            _placeholder: { color: 'muted' },
            _hover: { borderColor: 'ink.500' },
            _focusVisible: { borderColor: 'accent', boxShadow: '0 0 0 1px var(--chakra-colors-accent)' },
            _invalid: { borderColor: 'red.300' },
          },
        },
      },
      defaultProps: { variant: 'field' },
    },
    FormLabel: { baseStyle: { fontSize: 'sm', color: 'muted', mb: 1.5 } },
    Drawer: { baseStyle: { dialog: { bg: 'surface' } } },
    Tooltip: { baseStyle: { bg: 'ink.500', color: 'strong', borderRadius: 'md' } },
  },
});

export default theme;
