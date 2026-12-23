import { extendTheme } from '@chakra-ui/react';

const token = (light, dark) => ({ default: light, _dark: dark });

const theme = extendTheme({
  config: { initialColorMode: 'dark', useSystemColorMode: false },
  fonts: {
    heading: `'Sora', 'Manrope', system-ui, sans-serif`,
    body: `'Manrope', system-ui, sans-serif`,
    mono: `'JetBrains Mono', ui-monospace, monospace`,
  },
  colors: {
    brand: {
      50: '#fbf5e8', 100: '#f4e7c9', 200: '#ecd6a6', 300: '#e4c88f', 400: '#dcbc7c',
      500: '#c29d58', 600: '#9a7836', 700: '#7b5d26', 800: '#54401a', 900: '#2e230e',
    },
  },
  semanticTokens: {
    colors: {
      canvas: token('#f5f5f5', '#050505'),
      surface: token('#ffffff', '#0e0e0f'),
      raised: token('#ededed', '#171718'),
      hover: token('#e2e2e2', '#212123'),
      line: token('#dcdcdc', '#28282a'),
      strong: token('#111111', '#f5f3ee'),
      muted: token('#5f5d59', '#a19e97'),
      faint: token('#c4c2bd', '#48463f'),
      accent: token('#7b5d26', '#dcbc7c'),
      accentHover: token('#634a1c', '#ecd29c'),
      onAccent: token('#ffffff', '#17120a'),
      tint: token('#f6eedd', '#1b1710'),
      bubble: token('#161616', '#f1ece1'),
      onBubble: token('#ffffff', '#14120e'),
      onBubbleMuted: token('#b9b6af', '#6b6456'),
      lattice: token('#a88749', '#c9a866'),
      warn: token('#b04a06', '#ff9f5a'),
      danger: token('#c0303a', '#ff7f7f'),
    },
  },
  styles: {
    global: {
      'html, body, #root': { height: '100%' },
      body: { bg: 'canvas', color: 'strong' },
      '::selection': { bg: 'brand.300', color: '#14120e' },
      '*': { scrollbarWidth: 'thin', scrollbarColor: 'var(--chakra-colors-faint) transparent' },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
      },
    },
  },
  components: {
    Heading: { baseStyle: { fontWeight: 600, letterSpacing: '-0.03em' } },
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
