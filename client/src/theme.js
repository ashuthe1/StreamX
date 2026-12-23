import { extendTheme } from '@chakra-ui/react';

const token = (light, dark) => ({ default: light, _dark: dark });

const theme = extendTheme({
  config: { initialColorMode: 'dark', useSystemColorMode: false },
  fonts: {
    heading: `'Manrope', system-ui, sans-serif`,
    body: `'Manrope', system-ui, sans-serif`,
    mono: `'JetBrains Mono', ui-monospace, monospace`,
  },
  colors: {
    brand: {
      50: '#e3faf0', 100: '#c4f3de', 200: '#93e8c1', 300: '#66dba6', 400: '#41cb8f',
      500: '#2bb07a', 600: '#1f8a60', 700: '#1a6b4c', 800: '#16503a', 900: '#103a2b',
    },
  },
  semanticTokens: {
    colors: {
      canvas: token('#f6f8f7', '#0d1011'),
      surface: token('#ffffff', '#131718'),
      raised: token('#ecf0ee', '#1a1f21'),
      hover: token('#e1e7e4', '#232a2c'),
      line: token('#dbe2df', '#232a2c'),
      strong: token('#14201c', '#eef2f1'),
      muted: token('#586762', '#98a4a3'),
      faint: token('#c2ccc8', '#39444a'),
      accent: token('#1b7f58', '#41cb8f'),
      accentHover: token('#166a49', '#66dba6'),
      onAccent: token('#ffffff', '#0d1011'),
      tint: token('#dff3ea', '#14261f'),
      bubble: token('#1b7f58', '#1a6b4c'),
      warn: token('#a85507', '#f6ad55'),
      danger: token('#c53030', '#fc8181'),
    },
  },
  styles: {
    global: {
      'html, body, #root': { height: '100%' },
      body: { bg: 'canvas', color: 'strong' },
      '::selection': { bg: 'brand.300', color: '#0d1011' },
      '*': { scrollbarWidth: 'thin', scrollbarColor: 'var(--chakra-colors-faint) transparent' },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
      },
    },
  },
  components: {
    Heading: { baseStyle: { fontWeight: 700, letterSpacing: '-0.02em' } },
    Button: {
      baseStyle: { fontWeight: 600, borderRadius: 'lg' },
      variants: {
        primary: {
          bg: 'accent',
          color: 'onAccent',
          _hover: { bg: 'accentHover', _disabled: { bg: 'accent' } },
          _active: { bg: 'accentHover' },
        },
        quiet: {
          bg: 'surface',
          color: 'strong',
          border: '1px solid',
          borderColor: 'line',
          _hover: { bg: 'raised' },
          _active: { bg: 'hover' },
        },
        icon: { color: 'muted', _hover: { bg: 'raised', color: 'strong' }, _active: { bg: 'hover' } },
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
            _hover: { borderColor: 'faint' },
            _focusVisible: { borderColor: 'accent', boxShadow: '0 0 0 1px var(--chakra-colors-accent)' },
          },
        },
      },
      defaultProps: { variant: 'field' },
    },
    FormLabel: { baseStyle: { fontSize: 'sm', color: 'muted', mb: 1.5 } },
    Switch: { baseStyle: { track: { bg: 'faint', _checked: { bg: 'accent' } } } },
    Tooltip: { baseStyle: { bg: 'strong', color: 'canvas', borderRadius: 'md', px: 2.5, py: 1 } },
    Modal: { baseStyle: { dialog: { bg: 'surface', borderRadius: 'xl' } } },
  },
});

export default theme;
