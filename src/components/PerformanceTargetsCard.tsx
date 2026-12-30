import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import AppCard from './AppCard';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { usePerformanceTargets } from '../hooks/usePerformanceTargets';
import { targetActualText, targetDisplay, targetIcon, targetProgress, targetTitle } from '../lib/performanceTargets';
import type { ThemeColors } from '../constants/theme';

export default function PerformanceTargetsCard() {
  const { session, ageBand } = useProfile();
  return session?.user.id && ageBand === 'adult' ? <AccountCard key={session.user.id} userId={session.user.id} /> : null;
}

function AccountCard({ userId }: { userId: string }) {
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { targets, loading, error } = usePerformanceTargets(userId);
  const rows = Array.from({ length: Math.ceil(targets.length / 2) }, (_, index) => targets.slice(index * 2, index * 2 + 2));
  return (
    <AppCard tone="tonal">
      <Text style={styles.title}>Performance Targets</Text>
      {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading performance targets" />
        : error ? <Text style={styles.muted}>Performance targets could not be loaded. Try again when you return to Overview.</Text>
        : !targets.length ? <Text style={styles.muted}>Set personal strength, running or training targets in Fitness Goals.</Text>
        : rows.map((row, index) => (
          <View key={index} style={styles.row}>
            {row.map(target => {
              const display = targetDisplay(target, target.target_value);
              const { fraction, reached } = targetProgress(target);
              return <View key={target.id} style={styles.tile}>
                <Ionicons name={targetIcon(target.kind)} size={22} color={colors.accent} />
                <Text style={styles.value} adjustsFontSizeToFit numberOfLines={1}>
                  {display.value}{display.unit ? <Text style={styles.unit}> {display.unit}</Text> : null}
                </Text>
                <Text style={styles.label}>{targetTitle(target)}</Text>
                <Text style={styles.muted}>{targetActualText(target)}</Text>
                <View style={styles.track} accessibilityRole="progressbar"
                  accessibilityLabel={`${targetTitle(target)} progress`}
                  accessibilityValue={{ min: 0, max: 100, now: Math.floor(fraction*100) }}>
                  <View style={[styles.fill, { width: `${fraction*100}%` }]} />
                </View>
                {reached && <Text style={styles.reached}>Target reached</Text>}
              </View>;
            })}
            {row.length === 1 && <View style={styles.spacer} />}
          </View>
        ))}
    </AppCard>
  );
}
function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    title: { color: colors.text, fontSize: 20, fontWeight: '600' },
    row: { flexDirection: 'row', gap: 10 },
    tile: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderRadius: 12, padding: 12, gap: 6 },
    spacer: { flex: 1 },
    value: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
    unit: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    label: { color: colors.text, fontSize: 13, fontWeight: '600' },
    muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
    track: { height: 5, backgroundColor: colors.background, borderRadius: 4, overflow: 'hidden' },
    fill: { height: '100%', backgroundColor: colors.accent, borderRadius: 4 },
    reached: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  });
}
