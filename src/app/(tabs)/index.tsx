import Ionicons from '@expo/vector-icons/Ionicons';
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

import { spacing, type ThemeColors } from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useFood, type MealType } from '../../context/FoodContext';
import { useProfile } from '../../context/ProfileContext';
import { useProgress } from '../../context/ProgressContext';
import { useWorkout } from '../../context/WorkoutContext';
import { useDailySteps } from '../../hooks/useDailySteps';
import { activityName, activitySummary, useCompletedActivities } from '../../hooks/useCompletedActivities';
import { usePlans } from '../../hooks/usePlans';
import { formatPlanTime, localPlanDate, mealKind, occurrencesForDays, planKindLabel } from '../../lib/planner';

const MEALS: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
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
      <SectionHeader title="Today's plan" destination="Planner" onOpen={() => router.push('/planner')} styles={styles} colors={colors} />
      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading today's plan" color={colors.primary} />
      ) : error ? (
        <Text style={styles.secondary}>Couldn't load your schedule.</Text>
      ) : occurrences.length === 0 ? (
        <Text style={styles.secondary}>Nothing scheduled today.</Text>
      ) : (
        <>
          {occurrences.slice(0, 4).map(({ key, plan }, index) => {
            const icon: IconName = mealKind(plan.kind) ? 'restaurant-outline'
              : plan.kind === 'run' ? 'walk-outline'
                : plan.kind === 'cycling' ? 'bicycle-outline' : 'barbell-outline';
            return (
              <View key={key} style={[styles.listRow, index > 0 && styles.rowDivider]}>
                <View style={styles.iconTile}>
                  <Ionicons name={icon} size={19} color={colors.primary} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle} numberOfLines={2}>{plan.title}</Text>
                  <Text style={styles.secondary}>{planKindLabel(plan.kind)}</Text>
                </View>
                <Text style={styles.listTime}>{formatPlanTime(plan.localTime)}</Text>
              </View>
            );
          })}
          {occurrences.length > 4 && (
            <Text style={styles.secondary}>{occurrences.length - 4} more scheduled today</Text>
          )}
        </>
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
  const { currentWeight, loading: progressLoading } = useProgress();
  const { activeWorkout } = useWorkout();
  const { activities, historyLoading } = useCompletedActivities();
  const { steps, status: stepsStatus, error: stepsError, connect, refresh, loading: stepsLoading } = useDailySteps();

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

  const meals = useMemo(() => MEALS.map((meal) => ({
    meal,
    count: foodEntries.filter((entry) => entry.meal === meal).length,
  })), [foodEntries]);

  const completedToday = activities.filter((activity) => activity.date === today);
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
      <View style={styles.greeting}>
        <Text style={styles.date}>{dateLabel}</Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {greeting}{firstName ? `, ${firstName}` : ''}
        </Text>
      </View>

      {ageBand === 'adult' && (
        <View style={styles.card}>
          <SectionHeader title="Nutrition" destination="Food" onOpen={() => router.navigate('/(tabs)/food')} styles={styles} colors={colors} />
          {foodLoading ? (
            <ActivityIndicator accessibilityLabel="Loading nutrition" color={colors.primary} />
          ) : (
            <>
              <View style={styles.nutritionTop}>
                <View style={styles.rowCopy}>
                  <Text style={styles.metricValue}>{formatNumber(Math.round(totals.calories))}</Text>
                  <Text style={styles.secondary}>kcal logged today</Text>
                </View>
                <View style={styles.entriesPill}>
                  <Ionicons name="restaurant-outline" size={17} color={colors.primary} />
                  <Text style={styles.entriesText}>{foodEntries.length} {foodEntries.length === 1 ? 'item' : 'items'} logged</Text>
                </View>
              </View>

              <View style={styles.macros}>
                {([
                  ['Protein', totals.protein],
                  ['Carbs', totals.carbs],
                  ['Fat', totals.fat],
                ] as const).map(([label, value]) => (
                  <View key={label} style={styles.macro}>
                    <Text style={styles.macroLabel}>{label}</Text>
                    <Text style={styles.macroValue}>{formatNumber(value)} g</Text>
                  </View>
                ))}
              </View>

              <View style={styles.meals}>
                {meals.map(({ meal, count }) => (
                  <View
                    key={meal}
                    accessible
                    accessibilityLabel={`${meal}, ${count ? `${count} items logged` : 'nothing logged'}`}
                    style={styles.meal}
                  >
                    <View style={[styles.mealIndicator, count > 0 && styles.mealIndicatorLogged]}>
                      <Ionicons
                        name={count > 0 ? 'checkmark' : 'ellipse-outline'}
                        size={14}
                        color={count > 0 ? colors.primary : colors.textSecondary}
                      />
                    </View>
                    <Text style={styles.mealLabel}>{meal}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      )}

      <View style={styles.card}>
        <SectionHeader title="Activity" destination="Workouts" onOpen={() => router.navigate('/(tabs)/workout')} styles={styles} colors={colors} />
        <View style={styles.activityGrid}>
          <View style={styles.activityTile}>
            <Ionicons name="footsteps-outline" size={20} color={colors.primary} />
            <Text style={styles.tileValue}>
              {stepsStatus === 'connected' && steps !== null ? formatNumber(steps) : '—'}
            </Text>
            <Text style={styles.secondary}>Steps today</Text>
          </View>
          <View style={styles.activityTile}>
            <Ionicons name="barbell-outline" size={20} color={colors.primary} />
            <Text style={styles.tileValue}>{historyLoading ? '—' : completedToday.length}</Text>
            <Text style={styles.secondary}>Completed today</Text>
          </View>
        </View>
        {stepsStatus === 'connected' ? (
          <View style={styles.stepStatus}>
            <Text style={[styles.secondary, styles.rowCopy]}>
              {stepsLoading ? 'Syncing step data…' : steps === null ? 'Step data unavailable' : 'Device health connected'}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh steps" disabled={stepsLoading} onPress={() => void refresh()} style={styles.inlineButton}>
              <Ionicons name="refresh-outline" color={colors.primary} size={18} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.stepStatus}>
            <Text style={[styles.secondary, styles.rowCopy]}>
              {stepsStatus === 'unsupported' ? 'Steps unavailable on this device'
                : stepsStatus === 'error' ? stepsError ?? 'Unable to read step data'
                  : 'Device health not connected'}
            </Text>
            {stepsStatus !== 'unsupported' && (
              <Pressable accessibilityRole="button" onPress={() => void connect()} disabled={stepsLoading} style={styles.inlineButton}>
                {stepsLoading ? <ActivityIndicator color={colors.primary} size="small" />
                  : <Text style={styles.linkText}>{stepsStatus === 'error' ? 'Retry' : 'Connect'}</Text>}
              </Pressable>
            )}
          </View>
        )}

        {inProgress && (
          <View style={[styles.listRow, styles.rowDivider]}>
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
        ) : completedToday.length === 0 ? (
          <Text style={styles.secondary}>No completed workouts today.</Text>
        ) : (
          <>
            {completedToday.slice(0, 3).map((activity) => (
              <View
                key={activity.kind === 'run' ? `run-${activity.run.id}` : `strength-${activity.workout.id}`}
                style={[styles.listRow, styles.rowDivider]}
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
        )}
      </View>

      {!!userId && ageBand === 'adult' && (
        <Schedule key={userId} userId={userId} today={today} styles={styles} colors={colors} />
      )}

      {ageBand === 'adult' && (
        <View style={styles.card}>
          <SectionHeader title="Latest weight" destination="Progress" onOpen={openProgress} styles={styles} colors={colors} />
          {profileLoading || progressLoading ? (
            <ActivityIndicator accessibilityLabel="Loading latest weight" color={colors.primary} />
          ) : currentWeight === null ? (
            <Text style={styles.secondary}>No weight recorded.</Text>
          ) : (
            <View style={styles.weightRow}>
              <Ionicons name="scale-outline" size={24} color={colors.primary} />
              <Text style={styles.tileValue}>{formatNumber(currentWeight)}</Text>
              <Text style={styles.secondary}>lbs</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: { paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: 14, width: '100%', maxWidth: 720, alignSelf: 'center' },
    greeting: { gap: 4, paddingHorizontal: 2, paddingBottom: 2 },
    date: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    heading: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
    card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 12 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    sectionTitle: { fontSize: 17, color: colors.text, fontWeight: '800', flexShrink: 1 },
    sectionLink: { flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'flex-end', minHeight: 44, paddingLeft: 6, flexShrink: 1 },
    linkText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
    secondary: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
    nutritionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
    metricValue: { color: colors.text, fontSize: 36, letterSpacing: -1, fontWeight: '800', fontVariant: ['tabular-nums'] },
    entriesPill: { backgroundColor: colors.surfaceSecondary, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    entriesText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', flexShrink: 1 },
    macros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    macro: { flex: 1, minWidth: 76, backgroundColor: colors.surfaceSecondary, borderRadius: 12, padding: 10, gap: 4 },
    macroLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    macroValue: { color: colors.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
    meals: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4, paddingTop: 3 },
    meal: { flex: 1, minWidth: 57, alignItems: 'center', gap: 5 },
    mealIndicator: { width: 27, height: 27, borderRadius: 14, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
    mealIndicatorLogged: { backgroundColor: colors.primary + '1A' },
    mealLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '600', textAlign: 'center' },
    activityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    activityTile: { backgroundColor: colors.surfaceSecondary, borderRadius: 12, padding: 12, flex: 1, minWidth: 110, gap: 4 },
    tileValue: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
    stepStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
