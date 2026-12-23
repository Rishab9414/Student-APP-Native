import { Platform } from 'react-native';

export const BrandColors = {
  primary: '#00326d',
  primaryDark: '#00224d',
  primaryLight: '#1c5496',
  primarySoft: '#e8eff8',
  background: '#f5f7fb',
  card: '#ffffff',
  text: '#00326d',
  textSecondary: '#546880',
  textMuted: '#7d8fa4',
  border: '#d8e2ee',
  divider: '#eaf0f7',
  success: '#20A464',
  successSoft: '#E8F7EF',
  warning: '#F2A23A',
  warningSoft: '#FEF4E6',
  danger: '#E05252',
  dangerSoft: '#FDECEC',
  info: '#00326d',
  infoSoft: '#e8eff8',
  white: '#ffffff',
  black: '#000000',
  overlay: 'rgba(0, 22, 52, 0.5)',
} as const;

export const Colors = {
  light: {
    text: BrandColors.text,
    background: BrandColors.background,
    backgroundElement: BrandColors.card,
    backgroundSelected: BrandColors.primarySoft,
    textSecondary: BrandColors.textSecondary,
    primary: BrandColors.primary,
    primaryDark: BrandColors.primaryDark,
    border: BrandColors.border,
  },
  dark: {
    text: '#FFFFFF',
    background: '#181818',
    backgroundElement: '#242424',
    backgroundSelected: '#323232',
    textSecondary: '#B0B4BA',
    primary: '#7A7A7A',
    primaryDark: '#545454',
    border: '#333333',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Typography = {
  h1: { fontSize: 26, fontWeight: '700' as const, lineHeight: 32, color: BrandColors.text },
  h2: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26, color: BrandColors.text },
  h3: { fontSize: 17, fontWeight: '600' as const, lineHeight: 23, color: BrandColors.text },
  subtitle: { fontSize: 15, fontWeight: '600' as const, lineHeight: 20, color: BrandColors.text },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20, color: BrandColors.text },
  bodyMedium: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20, color: BrandColors.text },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16, color: BrandColors.textSecondary },
  label: { fontSize: 12, fontWeight: '600' as const, lineHeight: 16, color: BrandColors.textSecondary },
  small: { fontSize: 11, fontWeight: '500' as const, lineHeight: 14, color: BrandColors.textSecondary },
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const Shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
    android: {
      elevation: 2,
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
  }),
  elevated: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
    },
    android: {
      elevation: 4,
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
    },
  }),
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
