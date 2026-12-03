import { Platform } from 'react-native';
import { configureFonts, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/**
 * Shared REC Wellness design tokens:
 * Warm Linen canvas (#F5F2EA), Matte Ivory panels (#FCFBF8), Obsidian rail (#16151A),
 * REC Royal Purple (#681C98), REC Torch Gold (#EAB938), and flat matte pastel summary tiles.
 */
export const fontFamily = Platform.select({
  web: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  default: undefined,
});

export const palette = {
  bg: '#F5F2EA',
  surface: '#FCFBF8',
  surfacePure: '#FFFFFF',
  surfaceSubtle: '#EFECE4',
  obsidian: '#16151A',
  obsidianSoft: '#23212A',
  border: '#E6E1D6',
  borderStrong: '#D3CCB9',
  ink: '#18171C',
  inkSecondary: '#5C5866',
  inkMuted: '#85808F',

  /* REC Official Logo Colors */
  primary: '#681C98',
  primaryHover: '#521579',
  primarySoft: '#EFE6F8',
  primarySoftBorder: '#D7C4EF',
  primarySoftInk: '#4B1370',
  gold: '#EAB938',
  goldLight: '#F4D06F',
  white: '#FFFFFF',

  /* Flat matte pastel KPI tiles (zero glassmorphism, high-contrast dark ink) */
  tileLavenderBg: '#EAE0F7',
  tileLavenderBorder: '#D7C4EF',
  tileLavenderInk: '#2B1042',

  tileSageBg: '#DCEEE2',
  tileSageBorder: '#B8DEC4',
  tileSageInk: '#123A22',

  tileSandBg: '#F5E6C4',
  tileSandBorder: '#E6CE97',
  tileSandInk: '#422C05',

  tileCoralBg: '#F6DDD8',
  tileCoralBorder: '#E8BCB3',
  tileCoralInk: '#591610',

  tileBlueBg: '#DDE8F6',
  tileBlueBorder: '#C0D4EE',
  tileBlueInk: '#152C4A',

  /* Semantic status pills */
  successBg: '#DCEEE2',
  successBorder: '#B8DEC4',
  successInk: '#14472A',

  warningBg: '#F5E6C4',
  warningBorder: '#E6CE97',
  warningInk: '#664506',

  dangerBg: '#F6DDD8',
  dangerBorder: '#E8BCB3',
  dangerInk: '#7A1E15',

  infoBg: '#EFE6F8',
  infoBorder: '#D7C4EF',
  infoInk: '#4B1370',

  neutralBg: '#EFECE4',
  neutralBorder: '#DDD7CA',
  neutralInk: '#45414F',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

const fonts = fontFamily
  ? configureFonts({
      config: {
        fontFamily,
      },
    })
  : MD3LightTheme.fonts;

export const recPaperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 12,
  fonts,
  colors: {
    ...MD3LightTheme.colors,
    primary: palette.primary,
    onPrimary: palette.white,
    primaryContainer: palette.primarySoft,
    onPrimaryContainer: palette.primarySoftInk,
    secondary: palette.obsidian,
    onSecondary: palette.white,
    secondaryContainer: palette.surfaceSubtle,
    onSecondaryContainer: palette.ink,
    background: palette.bg,
    onBackground: palette.ink,
    surface: palette.surface,
    onSurface: palette.ink,
    surfaceVariant: palette.surfaceSubtle,
    onSurfaceVariant: palette.inkSecondary,
    outline: palette.borderStrong,
    outlineVariant: palette.border,
    error: palette.dangerInk,
    onError: palette.white,
    errorContainer: palette.dangerBg,
    onErrorContainer: palette.dangerInk,
    elevation: {
      level0: 'transparent',
      level1: palette.surface,
      level2: palette.surface,
      level3: palette.surface,
      level4: palette.surface,
      level5: palette.surface,
    },
  },
};
