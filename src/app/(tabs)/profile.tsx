import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { ProgressScreen } from './progress';

import {
  Pressable,

  ScrollView,

  StyleSheet,

  Text,

  View,
} from 'react-native';



import { useSafeAreaInsets } from 'react-native-safe-area-context';



import AppCard from '../../components/AppCard';

import {
  type ThemeColors,
  spacing
} from '../../constants/theme';

import { useAppearance } from '../../context/AppearanceContext';
import { useTutorial } from '../../context/TutorialContext';
import { useProfile } from '../../context/ProfileContext';
import { getWeightGoalProgress, useProgress } from '../../context/ProgressContext';



export default function ProfileScreen() {
  const router = useRouter();
  const { section: requestedSection } = useLocalSearchParams<{ section?: string }>();
  const section = requestedSection === 'progress' ? 'progress' : 'overview';
  const { advance, registerTarget } = useTutorial();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.screen}>
      <View style={styles.sectionHeader}>
        <ProfileIdentity />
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
      {section === 'progress' && (
        <Pressable accessibilityRole="button" accessibilityLabel="Open Progress Photos" onPress={() => router.push('/profile/progress-photos' as Href)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: spacing.lg, marginTop: spacing.sm, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
          <Ionicons name="camera-outline" size={22} color={colors.primary} />
          <Text style={{ flex: 1, color: colors.text, fontWeight: '700', fontSize: 15 }}>Progress Photos</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      )}
      {section === 'overview' ? <ProfileOverview /> : <ProgressScreen />}
    </View>
  );
}

function ProfileIdentity() {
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
      <AppCard>
        <Pressable
          style={styles.identityTop}
          onPress={() =>
            router.push('/profile/edit')
          }
        >
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {initials}
              </Text>
            </View>

            <View style={styles.avatarEditBadge}>
              <Ionicons
                name="pencil"
                size={12}
                color={colors.background}
              />
            </View>
          </View>

          <View style={styles.identityCopy}>
            <Text style={styles.identityName}>
              {firstName}
            </Text>

            <View style={styles.identityMetaRow}>
              <View style={styles.statusDot} />
              <Text style={styles.identityMeta}>
                {goalDirection}
              </Text>
              <Text style={styles.metaDivider}>
                •
              </Text>
              <Text style={styles.identityMeta}>
                {activityDisplay}
              </Text>
            </View>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color={colors.textSecondary}
          />
        </Pressable>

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

  const insets = useSafeAreaInsets();



  const router = useRouter();

  const { profile } = useProfile();
  const { start } = useTutorial();
  const { currentWeight: currentWeightNumber, startingWeight, loading: weightLoading } = useProgress();

  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);



  const calorieTarget =

    profile?.dailyCalorieTarget ?? 2200;



  const proteinTarget =

    profile?.proteinTarget ?? 180;



  const carbTarget =

    profile?.carbTarget ?? 190;



  const fatTarget =

    profile?.fatTarget ?? 80;



  const fitnessGoal =

    profile?.fitnessGoal ?? 'Not set';



  const goalWeightNumber =
    profile?.goalWeight ?? null;

  const weightRemaining =
    currentWeightNumber !== null &&
    goalWeightNumber !== null
      ? Math.abs(
          currentWeightNumber -
            goalWeightNumber
        )
      : null;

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

  const goalProgress = getWeightGoalProgress(startingWeight, currentWeightNumber, goalWeightNumber);

  const settings = [
    {
      label: 'Personal Information',
      icon: 'person-outline' as const,
      onPress: () =>
        router.push('/profile/edit'),
    },
    {
      label: 'Fitness Goals',
      icon: 'radio-button-on-outline' as const,
      onPress: () =>
        router.push('/profile/goals'),
    },
    {
      label: 'Nutrition Settings',
      icon: 'restaurant-outline' as const,
      onPress: () =>
        router.push('/profile/nutrition'),
    },
    {
      label: 'App Tutorial',
      icon: 'compass-outline' as const,
      onPress: start,
    },
    {
      label: 'Account Settings',
      icon: 'settings-outline' as const,
      onPress: () =>
        router.push('/profile/account'),
    },
  ];

  return (
    <ScrollView
      style={styles.screen}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.container,
        {
          paddingTop:
            spacing.md,
          paddingBottom:
            Math.max(
              insets.bottom,
              10
            ) + 100,
        },
      ]}
    >


      <AppCard>
        <Pressable
          style={styles.cardHeader}
          onPress={() =>
            router.push('/profile/goals')
          }
        >
          <Text style={styles.cardTitle}>
            Goal Progress
          </Text>
          <Ionicons
            name="chevron-forward"
            size={19}
            color={colors.textSecondary}
          />
        </Pressable>

        <View style={styles.goalSummary}>
          <Text style={styles.goalName}>
            {goalDirection}
          </Text>

          {weightRemaining !== null ? (
            <View style={styles.remainingWrap}>
              <Text style={styles.remainingValue}>
                {weightRemaining.toFixed(1)} lbs
              </Text>
              <Text style={styles.remainingLabel}>
                from goal
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${weightLoading ? 0 : goalProgress}%`,
              },
            ]}
          />
        </View>

        <View style={styles.progressLabels}>
          <Text style={styles.progressLabel}>
            {weightLoading ? 'Loading…' : currentWeightNumber !== null
              ? `${currentWeightNumber} lbs`
              : 'Current'}
          </Text>
          <Text style={styles.progressLabel}>
            {goalWeightNumber !== null
              ? `${goalWeightNumber} lbs`
              : 'Goal'}
          </Text>
        </View>
      </AppCard>

      <AppCard>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>
            Daily Targets
          </Text>

          <Pressable
            onPress={() =>
              router.push('/profile/nutrition')
            }
            hitSlop={10}
          >
            <Text style={styles.editText}>
              Edit
            </Text>
          </Pressable>
        </View>

        <View style={styles.targetGrid}>
          <View style={styles.targetTile}>
            <View
              style={[
                styles.metricIcon,
                styles.calorieIcon,
              ]}
            >
              <Ionicons
                name="flame"
                size={20}
                color="#FF5A5F"
              />
            </View>
            <View>
              <Text style={styles.targetValue}>
                {calorieTarget.toLocaleString()}
              </Text>
              <Text style={styles.targetLabel}>
                Calories
              </Text>
            </View>
          </View>

          <View style={styles.targetTile}>
            <View
              style={[
                styles.metricIcon,
                styles.proteinIcon,
              ]}
            >
              <Ionicons
                name="barbell"
                size={20}
                color="#55B9FF"
              />
            </View>
            <View>
              <Text style={styles.targetValue}>
                {proteinTarget}g
              </Text>
              <Text style={styles.targetLabel}>
                Protein
              </Text>
            </View>
          </View>

          <View style={styles.targetTile}>
            <View
              style={[
                styles.metricIcon,
                styles.carbIcon,
              ]}
            >
              <Ionicons
                name="leaf"
                size={20}
                color="#F6B93B"
              />
            </View>
            <View>
              <Text style={styles.targetValue}>
                {carbTarget}g
              </Text>
              <Text style={styles.targetLabel}>
                Carbs
              </Text>
            </View>
          </View>

          <View style={styles.targetTile}>
            <View
              style={[
                styles.metricIcon,
                styles.fatIcon,
              ]}
            >
              <Ionicons
                name="water"
                size={20}
                color="#F6B93B"
              />
            </View>
            <View>
              <Text style={styles.targetValue}>
                {fatTarget}g
              </Text>
              <Text style={styles.targetLabel}>
                Fat
              </Text>
            </View>
          </View>
        </View>
      </AppCard>

      <AppCard>
        <Text style={styles.cardTitle}>
          Settings
        </Text>

        <View style={styles.settingsList}>
          {settings.map(
            (item, index) => (
              <View key={item.label}>
                <Pressable
                  style={styles.settingRow}
                  onPress={item.onPress}
                >
                  <View
                    style={
                      styles.settingLeft
                    }
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={colors.text}
                    />
                    <Text
                      style={
                        styles.settingText
                      }
                    >
                      {item.label}
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={
                      colors.textSecondary
                    }
                  />
                </Pressable>

                {index <
                  settings.length - 1 && (
                  <View
                    style={styles.divider}
                  />
                )}
              </View>
            )
          )}
        </View>
      </AppCard>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    sectionHeader: {
      paddingTop: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
      gap: spacing.sm,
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
      backgroundColor: colors.surface,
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
      padding: spacing.lg,
      gap: spacing.md,
    },

    identityTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },

    avatarWrap: {
      width: 56,
      height: 56,
      position: 'relative',
    },

    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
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
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: -0.6,
    },

    avatarEditBadge: {
      position: 'absolute',
      right: -1,
      bottom: 2,
      width: 25,
      height: 25,
      borderRadius: 13,
      backgroundColor:
        colors.primary,
      borderWidth: 3,
      borderColor:
        colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },

    identityCopy: {
      flex: 1,
      gap: 5,
    },

    identityName: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.5,
    },

    identityMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 5,
    },

    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor:
        colors.primary,
    },

    identityMeta: {
      color:
        colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },

    metaDivider: {
      color:
        colors.textSecondary,
      fontSize: 10,
    },

    identityStats: {
      flexDirection: 'row',
      alignItems: 'stretch',
      marginTop: spacing.sm,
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
      fontSize: 8,
      fontWeight: '700',
      letterSpacing: 1,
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
      fontSize: 18,
      fontWeight: '700',
      letterSpacing: -0.35,
    },

    goalSummary: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent:
        'space-between',
      gap: spacing.md,
      marginTop: spacing.md,
    },

    goalName: {
      flex: 1,
      color: colors.text,
      fontSize: 15,
      fontWeight: '600',
    },

    remainingWrap: {
      alignItems: 'flex-end',
    },

    remainingValue: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '800',
    },

    remainingLabel: {
      color:
        colors.textSecondary,
      fontSize: 10,
      marginTop: 1,
    },

    progressTrack: {
      height: 12,
      borderRadius: 999,
      backgroundColor:
        colors.surfaceSecondary,
      overflow: 'hidden',
      marginTop: spacing.md,
    },

    progressFill: {
      height: '100%',
      borderRadius: 999,
      backgroundColor:
        colors.primary,
    },

    progressLabels: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      marginTop: 8,
    },

    progressLabel: {
      color:
        colors.textSecondary,
      fontSize: 10,
      fontWeight: '600',
    },

    editText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },

    targetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: spacing.md,
    },

    targetTile: {
      width: '48%',
      minHeight: 68,
      borderRadius: 12,
      backgroundColor:
        colors.surfaceSecondary,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    metricIcon: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calorieIcon: {
      backgroundColor:
        'rgba(255,90,95,0.10)',
    },

    proteinIcon: {
      backgroundColor:
        'rgba(85,185,255,0.10)',
    },

    carbIcon: {
      backgroundColor:
        'rgba(246,185,59,0.10)',
    },

    fatIcon: {
      backgroundColor:
        'rgba(246,185,59,0.10)',
    },

    targetValue: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.3,
    },

    targetLabel: {
      color:
        colors.textSecondary,
      fontSize: 10,
      marginTop: 2,
    },

    settingsList: {
      marginTop: spacing.sm,
    },

    settingRow: {
      minHeight: 48,
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
      paddingVertical: 8,
    },

    settingLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    settingText: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '500',
    },

    divider: {
      height: 1,
      backgroundColor:
        colors.border,
    },
    });
}
