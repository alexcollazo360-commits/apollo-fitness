/**
 * Apollo Ultra design tokens.
 *
 * `colors` remains the default dark palette for compatibility with screens
 * that have not yet been migrated to the appearance provider.
 */
export const darkColors = {
  background: '#151A20',
  surface: '#212830',
  surfaceSecondary: '#2D3742',
  primary: '#DCE8F1',
  accent: '#A7C2D6',
  onAccent: '#15212B',
  accentSurface: '#394C5D',
  heroSurface: '#2B3946',
  onPrimary: '#151A20',
  text: '#F2F5F8',
  textSecondary: '#B3C1CD',
  border: '#3C4955',
  success: '#A7C2D6',
  warning: '#FBBF24',
  danger: '#F87171',
};

export type ThemeColors = typeof darkColors;

export const lightColors: ThemeColors = {
  background: '#F3F5F6',
  surface: '#FFFFFF',
  surfaceSecondary: '#E3E8EB',
  primary: '#22292F',
  accent: '#526F85',
  onAccent: '#FFFFFF',
  accentSurface: '#DCE6ED',
  heroSurface: '#CDDBE4',
  onPrimary: '#FFFFFF',
  text: '#182129',
  textSecondary: '#52616D',
  border: '#CBD4DB',
  success: '#526F85',
  warning: '#A86500',
  danger: '#C43131',
};

export type AppearancePreference = 'light' | 'dark' | 'system';
export type ResolvedAppearance = 'light' | 'dark';

export const colorPalettes: Record<ResolvedAppearance, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};

export function resolveAppearance(
  preference: AppearancePreference,
  systemAppearance: 'light' | 'dark' | null | undefined,
): ResolvedAppearance {
  return preference === 'system'
    ? systemAppearance === 'dark' ? 'dark' : 'light'
    : preference;
}

// Keep the existing export unchanged until all screens use dynamic colors.
export const colors = darkColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const fontSize = {
  small: 13,
  body: 16,
  subtitle: 18,
  title: 20,
  screenTitle: 28,
};

export const theme = {
  colors,
  spacing,
  borderRadius,
  fontSize,
};
