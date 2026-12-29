import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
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
      <AppCard tone="hero">
        <View style={styles.identityTop}>
          <Pressable style={styles.avatarWrap} accessibilityRole="button"
            accessibilityLabel={photo.url ? 'Change profile photo' : 'Add profile photo'}
            accessibilityState={{ expanded: photoMenuOpen, disabled: !userId }}
            disabled={!userId}
            onPress={() => setPhotoMenuOpen(open => !open)}>
            <View style={styles.avatar}>
              {photo.url ? (
                <Image source={{ uri: photo.url }} style={styles.avatarImage}
                  contentFit="cover" cachePolicy="none" accessibilityLabel="Profile photo" />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}
              {(photo.busy || (!!userId && photo.checking)) && <View style={styles.avatarLoading}><ActivityIndicator color={colors.primary} /></View>}
            </View>
            {!!userId && <View style={styles.avatarEditBadge}>
              <Ionicons name="camera-outline" size={13} color={colors.onPrimary} />
            </View>}
          </Pressable>

          <Pressable style={styles.identityEdit} accessibilityRole="button"
            accessibilityLabel="Edit personal information" onPress={() => router.push('/profile/edit')}>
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
        </View>
        {photoMenuOpen && !!userId && (
          <View style={styles.photoMenu}>
            <Text style={styles.photoMenuTitle}>Profile photo</Text>
            <Text style={styles.photoMenuDescription}>Visible only in your account.</Text>
            <Pressable style={styles.photoMenuRow} disabled={photo.busy}
              accessibilityRole="button" onPress={() => void photo.change()}>
              <Ionicons name="image-outline" size={20} color={colors.text} />
              <Text style={styles.photoMenuAction}>{photo.url ? 'Change photo' : 'Choose photo'}</Text>
            </Pressable>
            {(photo.url || photo.error) && (
              <Pressable style={styles.photoMenuRow} disabled={photo.busy}
                accessibilityRole="button" onPress={() => void photo.remove()}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
                <Text style={[styles.photoMenuAction, { color: colors.danger }]}>Remove photo</Text>
              </Pressable>
            )}
            {photo.error && <>
              <Text accessibilityRole="alert" style={styles.photoMenuError}>{photo.error}</Text>
              <Pressable accessibilityRole="button" disabled={photo.busy} style={styles.photoMenuRow} onPress={() => void photo.refresh()}>
                <Ionicons name="refresh-outline" size={20} color={colors.text} />
                <Text style={styles.photoMenuAction}>Refresh photo</Text>
              </Pressable>
            </>}
            <Pressable accessibilityRole="button" style={styles.photoMenuRow} onPress={() => setPhotoMenuOpen(false)}>
              <Text style={styles.photoMenuAction}>Done</Text>
            </Pressable>
          </View>
        )}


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

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit daily step goal"
          onPress={() => router.push('/profile/goals')}
          style={styles.stepGoalRow}
        >
          <Ionicons name="footsteps-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.stepGoalTitle}>Daily step goal</Text>
            <Text style={styles.stepGoalValue}>{goalLoading ? 'Loading…' : `${stepGoal.toLocaleString()} steps`}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      </AppCard>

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
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },

    identityEdit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
    avatarImage: { width: '100%', height: '100%', borderRadius: 28 },
    avatarLoading: { ...StyleSheet.absoluteFill, borderRadius: 28, backgroundColor: colors.surfaceSecondary, justifyContent: 'center', alignItems: 'center' },
    photoMenu: { backgroundColor: colors.surface, borderRadius: 12, padding: 12, gap: 4 },
    photoMenuTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
    photoMenuDescription: { color: colors.textSecondary, fontSize: 13 },
    photoMenuRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
    photoMenuAction: { color: colors.text, fontSize: 16, fontWeight: '500' },
    photoMenuError: { color: colors.danger, fontSize: 13 },
    avatarWrap: {
      width: 56,
      height: 56,
      position: 'relative',
    },

    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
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
