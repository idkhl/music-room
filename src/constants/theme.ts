import { createTheme } from '@shopify/restyle';

const palette = {
  // Sombre & Profond
  deepSpace: '#0D0B1A',
  surfaceDark: '#1A172E',
  surfaceLight: '#272440',
  
  // Neon & Fun
  electricPink: '#FF0055',
  neonCyan: '#00F0FF',
  
  // Texte
  textPure: '#FFFFFF',
  textMuted: '#8F8B9E',
};

export const theme = createTheme({
  colors: {
    mainBackground: palette.deepSpace,
    surfaceBackground: palette.surfaceDark,
    surfaceHighlight: palette.surfaceLight,
    
    primary: palette.electricPink,
    secondary: palette.neonCyan,
    
    textMain: palette.textPure,
    textSecondary: palette.textMuted,
  },
  spacing: {
    xs: 4,
    s: 8,
    m: 16,
    l: 24,
    xl: 32,
    xxl: 48,
  },
  borderRadii: {
    s: 8,
    m: 16,
    l: 24,
    round: 9999, // Pour les boutons style "pilule"
  },
  textVariants: {
    header: {
      fontSize: 32,
      fontWeight: '900', // Très gras pour le côté moderne/fun
      color: 'textMain',
    },
    title: {
      fontSize: 20,
      fontWeight: 'bold',
      color: 'textMain',
    },
    body: {
      fontSize: 16,
      color: 'textSecondary',
    },
    tag: {
      fontSize: 12,
      fontWeight: 'bold',
      color: 'mainBackground',
      textTransform: 'uppercase',
    }
  },
});

export type Theme = typeof theme;