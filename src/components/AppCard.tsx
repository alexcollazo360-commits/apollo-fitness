import { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { borderRadius, spacing } from '../constants/theme';
import { useAppearance } from '../context/AppearanceContext';

type AppCardProps = PropsWithChildren<{ tone?: 'default' | 'tonal' | 'hero' | 'plain'; style?: StyleProp<ViewStyle> }>;

export default function AppCard({ children, tone = 'default', style }: AppCardProps) {
  const { colors } = useAppearance();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tone === 'hero' ? colors.heroSurface : tone === 'tonal' ? colors.surfaceSecondary : tone === 'plain' ? colors.background : colors.surface,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: 12,
  },
});
