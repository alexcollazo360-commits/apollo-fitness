import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing } from '../constants/theme';
import { useAppearance } from '../context/AppearanceContext';

type Props = {
  title: string;
  subtitle: string;
  expanded: boolean;
  onToggle: () => void;
  renderContent: () => ReactNode;
};

/** The same header, disclosure control and list spacing for all log accordions. */
export default function LogAccordion({ title, subtitle, expanded, onToggle, renderContent }: Props) {
  const { colors } = useAppearance();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        onPress={onToggle} style={styles.toggle}>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
      </Pressable>
      {expanded && <View style={styles.list}>{renderContent()}</View>}
    </>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '700' },
  subtitle: { fontSize: fontSize.body },
  list: { gap: spacing.md, paddingTop: spacing.sm },
});
