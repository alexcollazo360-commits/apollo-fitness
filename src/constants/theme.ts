/**
 * Apollo Ultra design tokens.
 *
 * `colors` remains the original dark palette for compatibility with screens
 * that have not yet been migrated to the appearance provider.
 */
export const darkColors = {
  background: '#0B0D10',
  surface: '#15181D',
  surfaceSecondary: '#1C2026',
  primary: '#4ADE80',
  text: '#F8FAFC',
  textSecondary: '#9CA3AF',
  border: '#2A2F37',
  success: '#4ADE80',
  warning: '#FBBF24',
  danger: '#F87171',
};

export type ThemeColors = typeof darkColors;

export const lightColors: ThemeColors = {
  background: '#F5F7F6',
  surface: '#FFFFFF',
  surfaceSecondary: '#E9EFEB',
  primary: '#16803D',
  text: '#17211B',
  textSecondary: '#56645B',
  border: '#D8E1DB',
  success: '#16803D',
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
  small: 12,
  body: 16,
  subtitle: 18,
  title: 24,
  screenTitle: 32,
};

export const theme = {
  colors,
  spacing,
  borderRadius,
  fontSize,
};
