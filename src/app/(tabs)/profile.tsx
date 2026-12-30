import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Image } from 'expo-image';
import { useProfilePhoto } from '../../hooks/useProfilePhoto';
import { ProgressScreen } from './progress';

import {
  Pressable,
  ActivityIndicator,

  ScrollView,

  StyleSheet,

  Text,

  View,
} from 'react-native';



import { useSafeAreaInsets } from 'react-native-safe-area-context';



import AppCard from '../../components/AppCard';
import PerformanceTargetsCard from '../../components/PerformanceTargetsCard';
import { SectionNavigationCard } from '../../components/PlannerCard';
import { useDailyStepGoal } from '../../hooks/useDailySteps';

import {
  type ThemeColors,
  spacing
} from '../../constants/theme';

import { useAppearance } from '../../context/AppearanceContext';
import { useTutorial } from '../../context/TutorialContext';
import { useProfile } from '../../context/ProfileContext';
import { useProgress } from '../../context/ProgressContext';



export default function ProfileScreen() {
  const router = useRouter();
  const { session, ageBand } = useProfile();
  const { section: requestedSection, tutorial } = useLocalSearchParams<{ section?: string; tutorial?: string }>();
  const section = requestedSection === 'progress' ? 'progress' : 'overview';
  const { advance, registerTarget, start } = useTutorial();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const insets = useSafeAreaInsets();
  const scrollRef = useRef<import('react-native').ScrollViewInstance>(null);
  const scrollOffset = useRef(0);
  const identityHeight = useRef(0);
  const previousSection = useRef(section);

  useFocusEffect(useCallback(() => {
    if (tutorial === '1') {
      start();
      router.setParams({ tutorial: '' });
    }
  }, [tutorial, start, router]));

  useEffect(() => {
    if (previousSection.current === section) return;
    previousSection.current = section;
    // Start the new section at its top without bringing back the scrolled-away identity.
    if (identityHeight.current > 0 && scrollOffset.current > identityHeight.current) {
      scrollRef.current?.scrollTo({ y: identityHeight.current, animated: false });
    }
  }, [section]);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 10) + 100 }}
      stickyHeaderIndices={[1]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
    >
      <View
        style={styles.identityHeader}
        onLayout={event => { identityHeight.current = event.nativeEvent.layout.height; }}
      >
        <ProfileIdentity key={`${session?.user.id ?? "signed-out"}:${ageBand ?? "unknown"}`} userId={ageBand === "adult" ? session?.user.id : undefined} />
      </View>
      <View style={styles.stickySelector}>
        <View style={styles.sectionSelector}>
          {(['overview', 'progress'] as const).map((item) => (
            <Pressable
              key={item}
              ref={(node) => { registerTarget(item, node, () => { router.setParams({ section: item }); advance(item); }); }}
              collapsable={false}
              accessibilityRole="tab"
              accessibilityState={{ selected: section === item }}
              onPress={() => { router.setParams({ section: item }); advance(item); }}
              style={[styles.sectionTab, section === item && styles.sectionTabActive]}
            >
              <Text style={[styles.sectionTabText, section === item && { color: colors.primary }]}>
                {item === 'overview' ? 'Overview' : 'Progress'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {section === 'overview' ? <ProfileOverview /> : <ProgressScreen />}
    </ScrollView>
  );
}

function ProfileIdentity({ userId }: { userId?: string }) {
  const photo = useProfilePhoto(userId);
  const router = useRouter();
  const { profile } = useProfile();
  const { currentWeight: currentWeightNumber, loading: weightLoading } = useProgress();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const fitnessGoal = profile?.fitnessGoal ?? 'Not set';
  const goalWeightNumber = profile?.goalWeight ?? null;
  const height =

    profile?.heightInches === null ||

    profile?.heightInches === undefined

      ? 'Not set'

      : `${Math.floor(

          profile.heightInches / 12

        )} ft ${

          profile.heightInches % 12

        } in`;



  const activityLevel =

    profile?.activityLevel ?? 'Not set';



  const firstName =
    profile?.displayName?.trim().split(/\s+/)[0] ||
    'Apollo Athlete';

  const initials =
    profile?.displayName
      ?.trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'AU';

  const goalDirection =
    currentWeightNumber !== null &&
    goalWeightNumber !== null
      ? currentWeightNumber >
        goalWeightNumber
        ? 'Lose Weight'
        : currentWeightNumber <
            goalWeightNumber
          ? 'Gain Weight'
          : 'Goal Reached'
      : fitnessGoal;

  const activityDisplay =
    activityLevel === 'Not set'
      ? 'Activity not set'
      : activityLevel;

  return (
      <AppCard tone="hero" style={styles.identityCard}>
        <Pressable style={styles.identityEdit} accessibilityRole="button"
          accessibilityLabel="Edit profile" onPress={() => router.push('/profile/edit')}>
          <Ionicons name="settings-outline" size={23} color={colors.primary} />
        </Pressable>
        <View style={styles.identityTop}>
          <View style={styles.avatar}>
            {photo.url ? (
              <Image source={{ uri: photo.url }} style={styles.avatarImage}
                contentFit="cover" cachePolicy="none" accessibilityLabel="Profile photo" />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
            {!!userId && photo.checking && <View style={styles.avatarLoading}><ActivityIndicator color={colors.primary} /></View>}
          </View>

          <View style={styles.identityCopy}>
            <Text style={styles.identityName}>{firstName}</Text>
            <View style={styles.identityMetaRow}>
              <Text style={styles.identityMeta}>{goalDirection}</Text>
              <Text style={styles.metaDivider}>•</Text>
              <Text style={styles.identityMeta}>{activityDisplay}</Text>
            </View>
          </View>
        </View>
        <View style={styles.identityStats}>
          <View style={styles.identityStat}>
            <Text style={styles.identityStatValue}>
              {weightLoading ? '…' : currentWeightNumber !== null
                ? `${currentWeightNumber} lbs`
                : '—'}
            </Text>
            <Text style={styles.identityStatLabel}>
              CURRENT
            </Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.identityStat}>
            <Text style={styles.identityStatValue}>
              {goalWeightNumber !== null
                ? `${goalWeightNumber} lbs`
                : '—'}
            </Text>
            <Text style={styles.identityStatLabel}>
              GOAL
            </Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.identityStat}>
            <Text style={styles.identityStatValue}>
              {height}
            </Text>
            <Text style={styles.identityStatLabel}>
              HEIGHT
            </Text>
          </View>
        </View>
      </AppCard>
  );
}

function ProfileOverview() {
  const router = useRouter();
  const { profile } = useProfile();
  const { goal: stepGoal, goalLoading } = useDailyStepGoal();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const targets = [
    { label: 'Calories', icon: 'flame-outline' as const, value: profile?.dailyCalorieTarget, unit: 'kcal' },
    { label: 'Protein', icon: 'barbell-outline' as const, value: profile?.proteinTarget, unit: 'g' },
    { label: 'Carbs', icon: 'leaf-outline' as const, value: profile?.carbTarget, unit: 'g' },
    { label: 'Fat', icon: 'water-outline' as const, value: profile?.fatTarget, unit: 'g' },
  ];

  return (
    <View style={styles.container}>
      <AppCard tone="tonal">
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Daily Targets</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit nutrition targets"
            onPress={() => router.push('/profile/nutrition')}
            style={styles.editAction}
          >
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>

        <View style={styles.targetGrid}>
          {[targets.slice(0, 2), targets.slice(2)].map((row, index) => (
            <View key={index} style={styles.targetRow}>
              {row.map(({ label, icon, value, unit }) => (
                <View key={label} style={styles.targetTile}>
                  <Ionicons name={icon} size={22} color={colors.accent} />
                  <Text style={styles.targetValue}>
                    {typeof value === 'number' && Number.isFinite(value)
                      ? <>{value.toLocaleString()} <Text style={styles.targetUnit}>{unit}</Text></>
                      : '—'}
                  </Text>
                  <Text style={styles.targetLabel}>{label}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.stepGoalRow}>
          <Ionicons name="footsteps-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.stepGoalTitle}>Daily step goal</Text>
            <Text style={styles.stepGoalValue}>{goalLoading ? 'Loading…' : `${stepGoal.toLocaleString()} steps`}</Text>
          </View>
        </View>
      </AppCard>

      <PerformanceTargetsCard />

      <SectionNavigationCard label="Fitness Goals" icon="radio-button-on-outline"
        onPress={() => router.push('/profile/goals')} />
      <SectionNavigationCard label="Account Settings" icon="settings-outline"
        onPress={() => router.push('/profile/account')} />
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    identityHeader: {
      paddingTop: spacing.md,
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.sm,
    },
    stickySelector: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.background,
    },
    sectionSelector: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 14,
      padding: 4,
      gap: 4,
    },
    sectionTab: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
    },
    sectionTabActive: {
      backgroundColor: colors.accentSurface,
    },
    sectionTabText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    screen: {
      flex: 1,
      backgroundColor:
        colors.background,
    },

    container: {
      padding: spacing.md,
      gap: spacing.md,
    },

    identityTop: {
      alignItems: 'center',
      gap: spacing.sm,
    },

    identityCard: { position: 'relative' },
    identityEdit: {
      position: 'absolute',
      top: 8,
      right: 8,
      zIndex: 1,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarImage: { width: '100%', height: '100%', borderRadius: 54 },
    avatarLoading: { ...StyleSheet.absoluteFill, borderRadius: 54, backgroundColor: colors.surfaceSecondary, justifyContent: 'center', alignItems: 'center' },
    avatar: {
      width: 108,
      height: 108,
      borderRadius: 54,
      overflow: 'hidden',
      borderWidth: 2,
      borderColor:
        colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.surfaceSecondary,
    },

    avatarText: {
      color: colors.text,
      fontSize: 38,
      fontWeight: '700',
      letterSpacing: -0.6,
    },

    identityCopy: {
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: 5,
    },

    identityName: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '700',
      letterSpacing: -0.5,
      textAlign: 'center',
    },

    identityMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 5,
    },

    identityMeta: {
      color:
        colors.textSecondary,
      fontSize: 13,
      fontWeight: '500',
      textAlign: 'center',
    },

    metaDivider: {
      color:
        colors.textSecondary,
      fontSize: 10,
    },

    identityStats: {
      flexDirection: 'row',
      alignItems: 'stretch',
      marginTop: spacing.xs,
    },

    identityStat: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minHeight: 46,
    },

    identityStatValue: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: -0.35,
    },

    identityStatLabel: {
      color:
        colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.5,
    },

    statDivider: {
      width: 1,
      backgroundColor:
        colors.border,
      marginVertical: 3,
    },

    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      gap: spacing.md,
    },

    cardTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '600',
    },
    editAction: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
    editText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
    targetGrid: { gap: 10 },
    targetRow: { flexDirection: 'row', gap: 10 },
    targetTile: {
      flex: 1,
      minWidth: 0,
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      gap: 6,
    },
    targetValue: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
    targetUnit: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    targetLabel: { color: colors.textSecondary, fontSize: 13 },
    stepGoalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingTop: 12,
      minHeight: 50,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    stepGoalTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
    stepGoalValue: { color: colors.textSecondary, fontSize: 13 },
  });
}
