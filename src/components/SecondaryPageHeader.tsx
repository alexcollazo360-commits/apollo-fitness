import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppearance } from '../context/AppearanceContext';

type HeaderAction = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
};

type Props = {
  title: string;
  onBack: () => void;
  backLabel?: string;
  backDisabled?: boolean;
  rightAction?: HeaderAction;
};

/** Shared secondary-screen header; equal side slots keep the title centered. */
export default function SecondaryPageHeader({
  title, onBack, backLabel = 'Back', backDisabled = false, rightAction,
}: Props) {
  const { colors } = useAppearance();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        accessibilityState={{ disabled: backDisabled }}
        disabled={backDisabled}
        onPress={onBack}
        style={({ pressed }) => [styles.action, styles.backAction, { opacity: backDisabled ? 0.4 : pressed ? 0.65 : 1 }]}
      >
        <Ionicons name="chevron-back" size={24} color={colors.text} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{title}</Text>
      {rightAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={rightAction.accessibilityLabel ?? rightAction.label}
          accessibilityState={{ disabled: !!rightAction.disabled }}
          disabled={rightAction.disabled}
          onPress={rightAction.onPress}
          style={({ pressed }) => [styles.action, styles.rightAction, { opacity: rightAction.disabled ? 0.4 : pressed ? 0.65 : 1 }]}
        >
          <Ionicons name={rightAction.icon} size={21} color={colors.primary} />
          <Text style={[styles.actionLabel, { color: colors.primary }]}>{rightAction.label}</Text>
        </Pressable>
      ) : <View style={styles.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4, gap: 8 },
  heading: { fontSize: 22, fontWeight: '600', flex: 1, textAlign: 'center' },
  action: { width: 50, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  backAction: { alignItems: 'flex-start' },
  rightAction: { gap: 2 },
  actionLabel: { fontSize: 10, fontWeight: '600', textAlign: 'center' },
});
