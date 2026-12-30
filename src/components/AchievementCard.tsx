import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import AppCard from './AppCard';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { calculateAchievements, localAchievementDate } from '../lib/achievements';
import { loadAchievementHistory } from '../lib/achievementHistory';
import { loadPerformanceTargets } from '../lib/performanceTargetStore';
import { isWeekly, localTargetWeek, targetDisplay, targetProgress, targetTitle } from '../lib/performanceTargets';

type Props = { compact?: boolean; onOpen?: () => void };
type Result = ReturnType<typeof calculateAchievements>;

export default function AchievementCard(props: Props) {
  const { session, ageBand } = useProfile();
  const userId = session?.user.id;
  if (!userId) return null;
  return <AccountAchievements key={`${userId}:${ageBand}`} userId={userId} includePerformance={ageBand === 'adult'} {...props} />;
}

function AccountAchievements({ userId, includePerformance, compact = false, onOpen }: Props & { userId: string; includePerformance: boolean }) {
  const { colors } = useAppearance();
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [targetError, setTargetError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [seen, setSeen] = useState<string[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const storageKey = 'apollo:achievement-celebrations:v1:' + userId;

  useFocusEffect(useCallback(() => {
    let active = true;
    let sequence = 0;
    let currentDate = localAchievementDate();

    async function refresh() {
      const request = ++sequence;
      setLoading(true);
      setError(false);
      try {
        const week = localTargetWeek();
        const [history, performance] = await Promise.all([
          loadAchievementHistory(userId),
          includePerformance ? loadPerformanceTargets(userId, week).catch(() => null) : Promise.resolve([]),
        ]);
        if (!active || request !== sequence) return;
        currentDate = localAchievementDate();
        const next = calculateAchievements(history.foodDates, history.activities, currentDate);
        setTargetError(performance === null);
        for (const target of performance ?? []) {
          const display = targetDisplay(target, target.target_value);
          next.badges.push({
            id: 'performance:' + target.id + ':' + target.updated_at + (isWeekly(target.kind) ? ':' + week : ''),
            title: targetTitle(target) + ' target',
            description: 'Reach ' + display.value + (display.unit ? ' ' + display.unit : '') + (isWeekly(target.kind) ? ' this week' : ''),
            value: targetProgress(target).reached ? 1 : 0,
            target: 1,
          });
        }
        setResult(next);
      } catch {
        if (active && request === sequence) {
          setError(true);
          setResult(null);
        }
      } finally {
        if (active && request === sequence) setLoading(false);
      }
    }

    void refresh();
    const timer = setInterval(() => {
      if (localAchievementDate() !== currentDate) {
        currentDate = localAchievementDate();
        void refresh();
      }
    }, 60000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => {
      active = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [userId, refreshKey, includePerformance]));

  useEffect(() => {
    if (compact) return;
    let active = true;
    void AsyncStorage.getItem(storageKey).then(raw => {
      if (!active) return;
      let value: unknown;
      try { value = raw ? JSON.parse(raw) : []; } catch { value = []; }
      setSeen(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
    }).catch(() => { if (active) setSeen([]); });
    return () => { active = false; };
  }, [compact, storageKey]);

  const unlocked = result?.badges.filter(badge => badge.value >= badge.target) ?? [];
  const newBadges = !compact && !loading && !error && seen !== null
    ? unlocked.filter(badge => !seen.includes(badge.id))
    : [];

  function dismissCelebration() {
    const next = [...new Set([...(seen ?? []), ...newBadges.map(badge => badge.id)])];
    setSeen(next);
    void AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
  }

  return (
    <AppCard>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.text }]}>{compact ? 'Your Streaks' : 'Streaks & Achievements'}</Text>
          {!compact && <Text style={[styles.muted, { color: colors.textSecondary }]}>Celebrate the habits you build.</Text>}
        </View>
        <Ionicons name="trophy-outline" size={23} color={colors.primary} />
      </View>
      {loading && <ActivityIndicator color={colors.primary} accessibilityLabel="Loading achievements" />}
      {!loading && error && (
        <View style={styles.section}>
          <Text style={[styles.muted, { color: colors.textSecondary }]}>Unable to load your streaks. Check your connection and try again.</Text>
          <Pressable accessibilityRole="button" onPress={() => setRefreshKey(value => value + 1)}>
            <Text style={[styles.link, { color: colors.primary }]}>Try again</Text>
          </Pressable>
        </View>
      )}
      {!loading && !error && result && (
        <>
          <View style={styles.metrics}>
            <View style={[styles.metric, { borderColor: colors.border }]}>
              <Ionicons name="flame-outline" size={21} color={colors.primary} />
              <Text style={[styles.metricValue, { color: colors.text }]}>{result.nutrition.current} <Text style={styles.unit}>{result.nutrition.current === 1 ? 'day' : 'days'}</Text></Text>
              <Text style={[styles.metricLabel, { color: colors.text }]}>Food logging</Text>
              <Text style={[styles.muted, { color: colors.textSecondary }]}>Best: {result.nutrition.longest} days</Text>
              {!compact && <Text style={[styles.muted, { color: colors.textSecondary }]}>{result.nutrition.completedCurrent ? 'Logged today' : 'Not logged today'}</Text>}
            </View>
            <View style={[styles.metric, { borderColor: colors.border }]}>
              <Ionicons name="calendar-outline" size={21} color={colors.primary} />
              <Text style={[styles.metricValue, { color: colors.text }]}>{result.workouts.current} <Text style={styles.unit}>{result.workouts.current === 1 ? 'week' : 'weeks'}</Text></Text>
              <Text style={[styles.metricLabel, { color: colors.text }]}>Active weeks</Text>
              <Text style={[styles.muted, { color: colors.textSecondary }]}>Best: {result.workouts.longest} weeks</Text>
              {!compact && <Text style={[styles.muted, { color: colors.textSecondary }]}>{result.workouts.completedCurrent ? 'Active this week' : 'Week still open'}</Text>}
            </View>
          </View>
          {compact ? (
            <Pressable accessibilityRole="button" onPress={onOpen} style={styles.header}>
              <Text style={[styles.link, { color: colors.primary }]}>{unlocked.length}/{result.badges.length} achievements · View all</Text>
              <Ionicons name="chevron-forward" size={17} color={colors.primary} />
            </Pressable>
          ) : (
            <>
              <Text style={[styles.muted, { color: colors.textSecondary }]}>A food logging day counts once. An active week means at least one completed workout, Monday–Sunday. Rest days are welcome.</Text>
              {newBadges.length > 0 && (
                <View style={[styles.celebration, { borderColor: colors.primary }]}>
                  <Ionicons name="sparkles-outline" size={23} color={colors.primary} />
                  <View style={styles.headerText}>
                    <Text accessibilityRole="header" style={[styles.metricLabel, { color: colors.text }]}>Achievement{newBadges.length > 1 ? 's' : ''} unlocked!</Text>
                    <Text style={[styles.muted, { color: colors.textSecondary }]}>{newBadges.map(badge => badge.title).join(' · ')}</Text>
                    <Pressable accessibilityRole="button" onPress={dismissCelebration}>
                      <Text style={[styles.link, { color: colors.primary }]}>Nice!</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              <View style={styles.header}>
                <Text style={[styles.metricLabel, { color: colors.text }]}>Achievements</Text>
                <Text style={[styles.muted, { color: colors.textSecondary }]}>{unlocked.length} of {result.badges.length} earned</Text>
              </View>
              {(showAll ? result.badges : [...unlocked, ...result.badges.filter(badge => badge.value < badge.target)].slice(0, 3)).map(badge => {
                const earned = badge.value >= badge.target;
                return (
                  <View key={badge.id} style={[styles.badge, { borderColor: colors.border }]} accessibilityLabel={badge.title + '. ' + badge.description + '. ' + (earned ? 'Earned' : Math.min(badge.value, badge.target) + ' of ' + badge.target)}>
                    <Ionicons name={earned ? 'trophy' : 'lock-closed-outline'} size={23} color={earned ? colors.primary : colors.textSecondary} />
                    <View style={styles.headerText}>
                      <Text style={[styles.metricLabel, { color: colors.text }]}>{badge.title}</Text>
                      <Text style={[styles.muted, { color: colors.textSecondary }]}>{badge.description}</Text>
                      {!earned && (
                        <View style={[styles.track, { backgroundColor: colors.border }]}>
                          <View style={[styles.fill, { backgroundColor: colors.accent, width: `${Math.min(100, badge.value / badge.target * 100)}%` }]} />
                        </View>
                      )}
                    </View>
                    <Text style={[styles.muted, { color: earned ? colors.primary : colors.textSecondary }]}>{earned ? 'Earned' : `${Math.min(badge.value, badge.target)}/${badge.target}`}</Text>
                  </View>
                );
              })}
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll(value => !value)} style={styles.header}>
                <Text style={[styles.link, { color: colors.primary }]}>{showAll ? 'Show fewer achievements' : 'Show all achievements'}</Text>
                <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
              </Pressable>
              {targetError && <Text style={[styles.muted, { color: colors.textSecondary }]}>Performance target achievements are temporarily unavailable.</Text>}
              <Text style={[styles.muted, { color: colors.textSecondary }]}>Achievements reflect your saved history and active targets. Editing or deleting logs or targets may change them. Weekly targets reset each Monday.</Text>
            </>
          )}
        </>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  headerText: { flex: 1 },
  title: { fontSize: 17, fontWeight: '800' },
  muted: { fontSize: 12, lineHeight: 17 },
  section: { gap: 10 },
  metrics: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  metric: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  metricValue: { fontSize: 23, fontWeight: '800' },
  unit: { fontSize: 13, fontWeight: '600' },
  metricLabel: { fontSize: 14, fontWeight: '700' },
  link: { fontSize: 13, fontWeight: '700', paddingVertical: 8 },
  celebration: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12, marginVertical: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 11 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 5 },
  fill: { height: '100%', borderRadius: 2 },
});
