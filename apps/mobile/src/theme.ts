import { Platform } from 'react-native';
import { configureFonts, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/**
 * Shared REC Wellness Warm Institutional design tokens.
 * Mirrors apps/admin-web/src/app/globals.css and Inter typography so web and mobile match identically.
 */
export const fontFamily = Platform.select({
  web: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  default: undefined,
});

export const palette = {
  bg: '#F8F7F4',
  surface: '#FFFFFF',
  surfaceSubtle: '#F2EFE9',
  border: '#E5E1D8',
  borderStrong: '#D4CFC3',
  ink: '#171A1F',
  inkSecondary: '#5A606B',
  inkMuted: '#7A808B',
  primary: '#0F5C5B',
  primaryHover: '#0B4746',
  primarySoft: '#E8F3F2',
  primarySoftInk: '#0B4746',
  white: '#FFFFFF',

  successBg: '#ECFDF3',
  successBorder: '#BBF7D0',
  successInk: '#166534',

  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  warningInk: '#92400E',

  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerInk: '#991B1B',

  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  infoInk: '#1E40AF',

  neutralBg: '#F3F4F6',
  neutralBorder: '#E2E8F0',
  neutralInk: '#475569',
} as const;

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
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
  roundness: 8,
  fonts,
  colors: {
    ...MD3LightTheme.colors,
    primary: palette.primary,
    onPrimary: palette.white,
    primaryContainer: palette.primarySoft,
    onPrimaryContainer: palette.primarySoftInk,
    secondary: palette.primaryHover,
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
