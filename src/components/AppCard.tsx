import { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderRadius, spacing } from '../constants/theme';
import { useAppearance } from '../context/AppearanceContext';

type AppCardProps = PropsWithChildren;

export default function AppCard({ children }: AppCardProps) {
  const { colors } = useAppearance();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
