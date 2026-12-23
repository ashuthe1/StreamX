import { extendTheme } from '@chakra-ui/react';

const token = (light, dark) => ({ default: light, _dark: dark });

const theme = extendTheme({
  config: { initialColorMode: 'dark', useSystemColorMode: false },
  fonts: {
    heading: `'Oxanium', 'Manrope', system-ui, sans-serif`,
    body: `'Manrope', system-ui, sans-serif`,
    mono: `'JetBrains Mono', ui-monospace, monospace`,
  },
  colors: {
    brand: {
      50: '#e6f9ff', 100: '#c9d2ff', 200: '#a5efff', 300: '#7fe8ff', 400: '#5ce1ff',
      500: '#2fb8dc', 600: '#3a45f0', 700: '#2b34c4', 800: '#1d2486', 900: '#12174f',
    },
  },
  semanticTokens: {
    colors: {
      canvas: token('#f2f4fb', '#06080f'),
      surface: token('#ffffff', '#0b0f1a'),
      raised: token('#e8ecf8', '#121828'),
      hover: token('#dce2f3', '#1a2236'),
      line: token('#d3daec', '#1e273d'),
      strong: token('#0c1226', '#e9eefc'),
      muted: token('#55607f', '#8e9ab8'),
      faint: token('#b5bfd8', '#33405f'),
      accent: token('#2b3be0', '#5ce1ff'),
      accentHover: token('#1f2cba', '#8bebff'),
      onAccent: token('#ffffff', '#04121a'),
      tint: token('#e4e8ff', '#0b1f33'),
      bubble: token('#3a45f0', '#3a45f0'),
      lattice: token('#5a68f5', '#7f8cff'),
      warn: token('#a85507', '#ffb454'),
      danger: token('#c8324d', '#ff7a90'),
    },
  },
  styles: {
    global: {
      'html, body, #root': { height: '100%' },
      body: { bg: 'canvas', color: 'strong' },
      '::selection': { bg: 'brand.300', color: '#04121a' },
      '*': { scrollbarWidth: 'thin', scrollbarColor: 'var(--chakra-colors-faint) transparent' },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
      },
    },
  },
  components: {
    Heading: { baseStyle: { fontWeight: 700, letterSpacing: '-0.01em' } },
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
