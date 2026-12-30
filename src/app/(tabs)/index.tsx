import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PhotoHero from '../../components/PhotoHero';
import { spacing, type ThemeColors } from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useFood } from '../../context/FoodContext';
import { useProfile } from '../../context/ProfileContext';
import { useProgress } from '../../context/ProgressContext';
import { useWorkout } from '../../context/WorkoutContext';
import { useDailySteps } from '../../hooks/useDailySteps';
import { activityName, activitySummary, useCompletedActivities } from '../../hooks/useCompletedActivities';
import { usePlans } from '../../hooks/usePlans';
import { formatPlanTime, localPlanDate, mealKind, occurrencesForDays, planKindLabel } from '../../lib/planner';

type Styles = ReturnType<typeof createStyles>;
type IconName = ComponentProps<typeof Ionicons>['name'];

function formatNumber(value: number) {
  return Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: 1 })
    : '—';
}

function SectionHeader({ title, destination, onOpen, styles, colors }: {
  title: string;
  destination: string;
  onOpen: () => void;
  styles: Styles;
  colors: ThemeColors;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={destination}
        onPress={onOpen}
        style={styles.sectionLink}
      >
        <Text style={styles.linkText}>{destination}</Text>
        <Ionicons name="chevron-forward" size={15} color={colors.primary} />
      </Pressable>
    </View>
  );
}

function Schedule({ userId, today, styles, colors }: {
  userId: string;
  today: string;
  styles: Styles;
  colors: ThemeColors;
}) {
  const { plans, loading, error } = usePlans(userId);
  const occurrences = useMemo(() => occurrencesForDays(plans, today, 1), [plans, today]);

  return (
    <View style={styles.card}>
      <SectionHeader title="Today's Plan" destination="Planner" onOpen={() => router.push('/planner')} styles={styles} colors={colors} />
      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading today's plan" color={colors.primary} />
      ) : error ? (
        <Text style={styles.secondary}>Couldn't load your schedule.</Text>
      ) : (
        <View style={styles.innerPanel}>
          {[false, true].map(isMeal => {
            const items = occurrences.filter(({ plan }) => mealKind(plan.kind) === isMeal);
            return (
              <View key={String(isMeal)} style={[styles.scheduleGroup, isMeal && styles.scheduleDivider]}>
                <View style={styles.listRow}>
                  <Ionicons name={isMeal ? 'restaurant-outline' : 'barbell-outline'} size={20} color={colors.primary} />
                  <Text style={[styles.rowTitle, styles.rowCopy]}>{isMeal ? 'Meals' : 'Workouts'}</Text>
                  {items.length > 0 && <Text style={styles.secondary}>{items.length} scheduled</Text>}
                </View>
                {items.length === 0 ? (
                  <Text style={styles.scheduleEmpty}>Nothing scheduled</Text>
                ) : (
                  <>
                    {items.slice(0, 2).map(({ key, plan }) => (
                      <View key={key} style={styles.scheduleItem}>
                        <View style={styles.rowCopy}>
                          <Text style={styles.rowTitle} numberOfLines={2}>{plan.title}</Text>
                          <Text style={styles.secondary}>{planKindLabel(plan.kind)}</Text>
                        </View>
                        <Text style={styles.listTime}>{formatPlanTime(plan.localTime)}</Text>
                      </View>
                    ))}
                    {items.length > 2 && <Text style={styles.scheduleEmpty}>{items.length - 2} more scheduled</Text>}
                  </>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { profile, ageBand, session, loading: profileLoading } = useProfile();
  const { foodEntries, loading: foodLoading, refreshFoodEntries } = useFood();
  const { currentWeight, weightEntries, loading: progressLoading } = useProgress();
  const { activeWorkout } = useWorkout();
  const { activities, historyLoading } = useCompletedActivities();
  const { steps, history: stepHistory, goal: stepGoal, status: stepsStatus, error: stepsError, connect, refresh, loading: stepsLoading } = useDailySteps();

  const [showStepHistory, setShowStepHistory] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const foodRefreshRef = useRef(refreshFoodEntries);
  foodRefreshRef.current = refreshFoodEntries;
  const userId = session?.user.id;

  // Refresh today's log on focus/foreground transitions, including a local
  // date rollover while Home remains open. The provider still owns the data.
  useFocusEffect(useCallback(() => {
    let day = localPlanDate();
    const syncFood = () => {
      if (ageBand === 'adult' && userId) {
        void foodRefreshRef.current().catch(() => {});
      }
    };
    const updateDate = () => {
      const date = new Date();
      const nextDay = localPlanDate(date);
      setNow(date);
      if (nextDay !== day) {
        day = nextDay;
        syncFood();
      }
    };
    setNow(new Date());
    syncFood();
    const timer = setInterval(updateDate, 60_000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        day = localPlanDate();
        setNow(new Date());
        syncFood();
      }
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [ageBand, userId]));

  const today = localPlanDate(now);
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.displayName?.trim().split(/\s+/)[0];

  const totals = useMemo(() => foodEntries.reduce((sum, entry) => ({
    calories: sum.calories + entry.calories,
    protein: sum.protein + entry.protein,
    carbs: sum.carbs + entry.carbs,
    fat: sum.fat + entry.fat,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 }), [foodEntries]);

  const completedToday = activities.filter((activity) => activity.date === today);
  const durations = completedToday.map(activity => {
    const seconds = activity.kind === 'strength'
      ? (Date.parse(activity.workout.completedAt) - Date.parse(activity.workout.startedAt)) / 1000
      : activity.run.durationSeconds;
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
  });
  const recordedSeconds = durations.reduce<number>((sum, seconds) => sum + (seconds ?? 0), 0);
  const trainingTime = durations.some(seconds => seconds === null) ? 'Time unavailable'
    : recordedSeconds > 0 && recordedSeconds < 60 ? '<1 min training'
      : `${Math.round(recordedSeconds / 60).toLocaleString()} min training`;
  const calorieTarget = profile?.dailyCalorieTarget ?? 0;
  const calorieFraction = calorieTarget > 0 ? Math.min(1, Math.max(0, totals.calories / calorieTarget)) : 0;
  const stepFraction = steps === null ? 0 : Math.max(0, Math.min(1, steps / Math.max(1, stepGoal)));
  const trend = useMemo(() => {
    const seen = new Set<string>();
    const entries = weightEntries.filter(entry => {
      if (!Number.isFinite(entry.weight) || entry.weight <= 0 || seen.has(entry.loggedDate)) return false;
      seen.add(entry.loggedDate);
      return true;
    }).slice(0, 7).reverse();
    if (entries.length < 2) return null;
    const values = entries.map(entry => entry.weight);
    const min = Math.min(...values), max = Math.max(...values);
    const range = Math.max(1, max - min);
    const points = values.map((value, index) => `${4 + index * 100 / (values.length - 1)},${32 - (value - min) * 26 / range}`).join(' ');
    return { points, count: entries.length };
  }, [weightEntries]);
  const inProgress = activeWorkout && !activeWorkout.completedAt ? activeWorkout : null;

  function openProgress() {
    router.navigate({ pathname: '/(tabs)/profile', params: { section: 'progress' } });
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <PhotoHero kind="home" style={styles.greeting}>
        <Text style={styles.date}>{dateLabel}</Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {greeting}{firstName ? `, ${firstName}` : ''}
        </Text>
      </PhotoHero>

      {!!userId && ageBand === 'adult' && (
        <Schedule key={userId} userId={userId} today={today} styles={styles} colors={colors} />
      )}

      {ageBand === 'adult' && (
        <View style={[styles.card, styles.nutritionCard]}>
          <SectionHeader title="Nutrition" destination="Food" onOpen={() => router.navigate('/(tabs)/food')} styles={styles} colors={colors} />
          {foodLoading ? (
            <ActivityIndicator accessibilityLabel="Loading nutrition" color={colors.primary} />
          ) : (
            <>
              <View style={styles.nutritionTop}>
                <View style={styles.ring}
                  accessible accessibilityLabel={`${formatNumber(Math.round(totals.calories))} kcal logged${calorieTarget > 0 ? ` of ${formatNumber(calorieTarget)}` : ''}`}>
                  <Svg width="100%" height="100%" viewBox="0 0 112 112">
                    <Circle cx={56} cy={56} r={49} stroke={colors.background} strokeWidth={8} fill="none" />
                    {calorieFraction > 0 && (
                      <Circle cx={56} cy={56} r={49} stroke={colors.accent} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={2 * Math.PI * 49} strokeDashoffset={2 * Math.PI * 49 * (1 - calorieFraction)} rotation={-90} origin="56,56" />
                    )}
                  </Svg>
                  <View style={styles.ringLabel}>
                    <Text style={styles.ringValue} adjustsFontSizeToFit numberOfLines={1}>{formatNumber(Math.round(totals.calories))}</Text>
                    <Text style={styles.ringCaption}>{calorieTarget > 0 ? `of ${formatNumber(calorieTarget)}` : 'logged'}</Text>
                    <Text style={styles.ringCaption}>kcal</Text>
                  </View>
                </View>
                <View style={styles.macros}>
                  {([
                    ['Protein', totals.protein, profile?.proteinTarget],
                    ['Carbs', totals.carbs, profile?.carbTarget],
                    ['Fat', totals.fat, profile?.fatTarget],
                  ] as const).map(([label, value, target]) => (
                    <View key={label} style={styles.macro}>
                      <View style={styles.macroHeader}>
                        <Text style={styles.macroLabel}>{label}</Text>
                        <Text style={styles.macroValue}>{formatNumber(value)}{target && target > 0 ? ` / ${formatNumber(target)}` : ''} g</Text>
                      </View>
                      {target && target > 0 ? (
                        <View style={styles.stepsTrack}><View style={[styles.stepsFill, { width: `${Math.max(0, Math.min(100, value / target * 100))}%` }]} /></View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
              <View style={[styles.listRow, styles.nutritionFooter]}>
                <Ionicons name="restaurant-outline" size={17} color={colors.textSecondary} />
                <Text style={[styles.secondary, styles.rowCopy]}>{foodEntries.length} {foodEntries.length === 1 ? 'item' : 'items'} logged</Text>
                <Pressable accessibilityRole="button" onPress={() => router.push('/food/add')} style={styles.inlineButton}>
                  <Text style={styles.linkText}>Log food</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      )}

      <View style={styles.activitySection}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Activity</Text>
        <View style={styles.activityGrid}>
          <View style={styles.activityTile}>
            <Ionicons name="footsteps-outline" size={20} color={colors.primary} />
            <Text style={styles.tileValue}>{stepsStatus === 'connected' && steps !== null ? formatNumber(steps) : '—'}</Text>
            <Text style={styles.rowTitle}>Daily steps</Text>
            {stepsStatus === 'connected' ? (
              <>
                <View style={styles.stepsTrack}><View style={[styles.stepsFill, { width: `${stepFraction * 100}%` }]} /></View>
                <Text style={styles.secondary}>{steps === null ? 'Data unavailable' : `of ${stepGoal.toLocaleString()} steps`}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Refresh steps" disabled={stepsLoading} onPress={() => void refresh()} style={styles.inlineButton}>
                  <Text style={styles.linkText}>{stepsLoading ? 'Syncing…' : 'Refresh'}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.secondary}>{stepsStatus === 'unsupported' ? 'Not available on this device'
                  : stepsStatus === 'error' ? 'Unable to read steps' : 'Health not connected'}</Text>
                {stepsStatus !== 'unsupported' && (
                  <Pressable accessibilityRole="button" onPress={() => void connect()} disabled={stepsLoading} style={styles.inlineButton}>
                    {stepsLoading ? <ActivityIndicator color={colors.primary} size="small" /> : <Text style={styles.linkText}>{stepsStatus === 'error' ? 'Retry' : 'Connect'}</Text>}
                  </Pressable>
                )}
              </>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Open Workouts" onPress={() => router.navigate('/(tabs)/workout')} style={styles.activityTile}>
            <View style={styles.sectionHeader}>
              <Ionicons name="barbell-outline" size={20} color={colors.primary} />
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </View>
            <Text style={styles.tileValue}>{historyLoading ? '—' : completedToday.length}</Text>
            <Text style={styles.rowTitle}>Workouts today</Text>
            <View style={styles.tileDivider} />
            <Text style={styles.secondary}>{historyLoading ? 'Loading…' : trainingTime}</Text>
          </Pressable>
        </View>
        {stepsStatus === 'error' && !!stepsError && <Text style={styles.secondary}>{stepsError}</Text>}

        {stepsStatus === 'connected' && (
          <View style={styles.stepHistoryPanel}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showStepHistory }}
              onPress={() => setShowStepHistory(value => !value)} style={styles.stepHistoryToggle}>
              <Text style={styles.rowTitle}>Step history</Text>
              <Ionicons name={showStepHistory ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
            </Pressable>
            {showStepHistory && (
              <View style={styles.stepHistoryContent}>
                <Text style={styles.secondary}>{steps === null ? '—' : steps.toLocaleString()} / {stepGoal.toLocaleString()} steps today</Text>
                <View style={styles.stepsTrack}>
                  <View style={[styles.stepsFill, { width: `${Math.min(100, (steps ?? 0) / Math.max(1, stepGoal) * 100)}%` }]} />
                </View>
                <Text style={styles.secondary}>Last 7 days</Text>
                <View style={styles.stepsChart}>
                  {stepHistory.map(entry => (
                    <View key={entry.date} style={styles.stepsDay}
                      accessible accessibilityLabel={`${entry.date}: ${entry.steps === null ? 'No data' : entry.steps.toLocaleString() + ' steps'}`}>
                      <Text style={styles.stepsDayValue} adjustsFontSizeToFit numberOfLines={1}>{entry.steps === null ? '—' : entry.steps.toLocaleString()}</Text>
                      <View style={styles.stepsBarTrack}>
                        <View style={[styles.stepsBar, { height: `${entry.steps === null ? 0 : Math.min(100, entry.steps / Math.max(1, stepGoal) * 100)}%` }]} />
                      </View>
                      <Text style={styles.stepsDayValue}>{new Date(`${entry.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.secondary}>{stepHistory.some(entry => entry.steps !== null)
                  ? `Average: ${Math.round(stepHistory.reduce((total, entry) => total + (entry.steps ?? 0), 0) / stepHistory.filter(entry => entry.steps !== null).length).toLocaleString()} steps across available days`
                  : 'No step history available yet.'}</Text>
              </View>
            )}
          </View>
        )}

        {(inProgress || historyLoading || completedToday.length > 0) && (
          <View style={styles.card}>
            {inProgress && (
              <View style={styles.listRow}>
                <View style={styles.iconTile}>
                  <Ionicons name="time-outline" size={20} color={colors.primary} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle} numberOfLines={2}>{inProgress.name}</Text>
                  <Text style={styles.secondary}>
                    In progress · {inProgress.exercises.length} {inProgress.exercises.length === 1 ? 'exercise' : 'exercises'}
                  </Text>
                </View>
              </View>
            )}

            {historyLoading ? (
              <ActivityIndicator accessibilityLabel="Loading completed activities" color={colors.primary} />
            ) : completedToday.length > 0 ? (
              <>
                {completedToday.slice(0, 3).map((activity, index) => (
                  <View
                    key={activity.kind === 'run' ? `run-${activity.run.id}` : `strength-${activity.workout.id}`}
                    style={[styles.listRow, (inProgress || index > 0) && styles.rowDivider]}
                  >
                    <View style={styles.iconTile}><Ionicons name="checkmark" size={20} color={colors.primary} /></View>
                    <View style={styles.rowCopy}>
                      <Text style={styles.rowTitle} numberOfLines={2}>{activityName(activity)}</Text>
                      <Text style={styles.secondary}>{activitySummary(activity)}</Text>
                    </View>
                  </View>
                ))}
                {completedToday.length > 3 && <Text style={styles.secondary}>{completedToday.length - 3} more completed today</Text>}
              </>
            ) : null}
          </View>
        )}
      </View>

      {ageBand === 'adult' && (
        <View style={styles.card}>
          <SectionHeader title="Progress" destination="Details" onOpen={openProgress} styles={styles} colors={colors} />
          {profileLoading || progressLoading ? (
            <ActivityIndicator accessibilityLabel="Loading latest weight" color={colors.primary} />
          ) : currentWeight === null ? (
            <Text style={styles.secondary}>No weight recorded.</Text>
          ) : (
            <View style={[styles.listRow, styles.progressRow]}>
              <Ionicons name="scale-outline" size={25} color={colors.primary} />
              <View style={styles.rowCopy}>
                <View style={styles.weightRow}>
                  <Text style={styles.tileValue}>{formatNumber(currentWeight)}</Text>
                  <Text style={styles.secondary}>lbs</Text>
                </View>
                <Text style={styles.secondary}>{weightEntries.length ? 'Last recorded weight' : 'Profile weight'}</Text>
              </View>
              {trend && (
                <View style={styles.trend} accessible accessibilityLabel={`Weight trend from the last ${trend.count} recorded days`}>
                  <Svg width={108} height={38} viewBox="0 0 108 38">
                    <Polyline points={trend.points} stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                  </Svg>
                  <Text style={styles.ringCaption}>Last {trend.count} recorded days</Text>
                </View>
              )}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    stepHistoryPanel: { backgroundColor: colors.surfaceSecondary, borderRadius: 12, paddingHorizontal: 12 },
    stepHistoryToggle: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
    stepHistoryContent: { gap: 10, paddingBottom: 12 },
    stepsTrack: { height: 6, borderRadius: 8, backgroundColor: colors.background, overflow: 'hidden' },
    stepsFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 8 },
    stepsChart: { flexDirection: 'row', gap: 4, alignItems: 'flex-end' },
    stepsDay: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5 },
    stepsDayValue: { color: colors.textSecondary, fontSize: 11, fontVariant: ['tabular-nums'] },
    stepsBarTrack: { width: '75%', height: 72, backgroundColor: colors.background, borderRadius: 5, overflow: 'hidden', justifyContent: 'flex-end' },
    stepsBar: { width: '100%', backgroundColor: colors.accent, borderRadius: 5 },

    screen: { flex: 1, backgroundColor: colors.background },
    container: { paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
    greeting: { gap: 4, minHeight: 100, padding: 16, justifyContent: 'center' },
    date: { color: colors.textSecondary, fontSize: 13, fontWeight: '500' },
    heading: { color: colors.text, fontSize: 23, fontWeight: '700', letterSpacing: -0.5 },
    card: { backgroundColor: colors.surfaceSecondary, borderRadius: 16, padding: 16, gap: 10 },
    nutritionCard: { backgroundColor: colors.surfaceSecondary },
    innerPanel: { backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 12 },
    scheduleGroup: { paddingVertical: 12, gap: 5 },
    scheduleDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    scheduleEmpty: { color: colors.textSecondary, fontSize: 13, paddingLeft: 30 },
    scheduleItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 30, paddingTop: 4 },
    ring: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
    ringLabel: { position: 'absolute', width: 80, alignItems: 'center', justifyContent: 'center' },
    ringValue: { color: colors.text, fontSize: 25, fontWeight: '700', fontVariant: ['tabular-nums'] },
    ringCaption: { color: colors.textSecondary, fontSize: 11, textAlign: 'center' },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    sectionTitle: { fontSize: 20, color: colors.text, fontWeight: '600', flexShrink: 1 },
    sectionLink: { flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'flex-end', minHeight: 44, paddingLeft: 6, flexShrink: 1 },
    linkText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
    secondary: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
    nutritionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
    macros: { flex: 1, minWidth: 112, gap: 10 },
    macro: { gap: 5 },
    macroHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
    macroLabel: { color: colors.text, fontSize: 13, fontWeight: '600' },
    macroValue: { color: colors.textSecondary, fontSize: 12, fontVariant: ['tabular-nums'] },
    nutritionFooter: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 2 },
    activitySection: { gap: 10 },
    activityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'stretch' },
    activityTile: { backgroundColor: colors.surfaceSecondary, borderRadius: 16, padding: 14, flex: 1, minWidth: 130, gap: 7 },
    tileDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 2 },
    progressRow: { flexWrap: 'wrap' },
    trend: { backgroundColor: colors.surface, borderRadius: 12, padding: 8, alignItems: 'center', gap: 3 },
    tileValue: { fontSize: 26, fontWeight: '700', color: colors.text, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
    inlineButton: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
    listRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12 },
    iconTile: { backgroundColor: colors.surfaceSecondary, borderRadius: 11, width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
    rowCopy: { flex: 1, minWidth: 0, gap: 3 },
    rowTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
    listTime: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', textAlign: 'right', flexShrink: 1 },
    weightRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  });
}
