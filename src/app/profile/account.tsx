import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppCard from '../../components/AppCard';
import {
  fontSize,
  spacing,
  type AppearancePreference,
  type ThemeColors,
} from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import { SectionNavigationCard } from '../../components/PlannerCard';
import { supabase } from '../../lib/supabase';

const APPEARANCE_OPTIONS: {
  value: AppearancePreference;
  title: string;
  description: string;
}[] = [
  {
    value: 'system',
    title: 'System Default',
    description: 'Match your device appearance',
  },
  {
    value: 'light',
    title: 'Light',
    description: 'Use the light appearance',
  },
  {
    value: 'dark',
    title: 'Dark',
    description: 'Use the dark appearance',
  },
];

export default function AccountSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, preference, setPreference } = useAppearance();
  const { ageBand, profile } = useProfile();
  const styles = useMemo(() => createStyles(colors), [colors]);

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      if (Platform.OS === 'web') {
        window.alert('There was a problem signing you out.');
      } else {
        Alert.alert(
          'Unable to sign out',
          'There was a problem signing you out.'
        );
      }
      return;
    }

    router.replace('/auth/login');
  }

  function confirmSignOut() {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        'Are you sure you want to sign out?'
      );
      if (confirmed) {
        void handleSignOut();
      }
      return;
    }

    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => { void handleSignOut(); },
      },
    ]);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: insets.top + spacing.lg,
          paddingBottom: Math.max(insets.bottom, 10) + spacing.xxl,
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Account Settings</Text>
        <Text style={styles.subtitle}>
          Manage your Apollo Ultra account and preferences.
        </Text>
      </View>

      <AppCard>
        <Text style={styles.sectionTitle}>Appearance</Text>
        <Text style={styles.description}>
          Choose how Apollo Ultra looks on this device.
        </Text>

        <View style={styles.appearanceOptions}>
          {APPEARANCE_OPTIONS.map((option) => {
            const selected = preference === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={option.title}
                onPress={() => { void setPreference(option.value); }}
                style={({ pressed }) => [
                  styles.appearanceOption,
                  selected && styles.appearanceOptionSelected,
                  pressed && styles.buttonPressed,
                ]}
              >
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>{option.title}</Text>
                  <Text style={styles.optionDescription}>
                    {option.description}
                  </Text>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    selected && styles.radioOuterSelected,
                  ]}
                >
                  {selected ? <View style={styles.radioInner} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard>
        <Text style={styles.sectionTitle}>Notifications</Text>
        <Text style={styles.description}>Manage workout and meal planner reminders.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/meal-journal' as Href)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14 }}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>Meal journal</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/profile/notifications' as Href)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14 }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Reminder settings</Text>
        </Pressable>
      </AppCard>

      {ageBand === 'adult' && profile?.onboardingCompleted && (
        <AppCard>
          <Text style={styles.sectionTitle}>Help & Support</Text>
          <SectionNavigationCard label="App Tutorial" icon="compass-outline"
            onPress={() => router.dismissTo({ pathname: '/(tabs)/profile', params: { section: 'overview', tutorial: '1' } } as Href)} />
        </AppCard>
      )}

      <AppCard>
        <Text style={styles.sectionTitle}>Legal & Privacy</Text>
        <Pressable accessibilityRole="link" onPress={() => router.push('/legal/terms' as Href)}><Text style={{ color: colors.primary, fontWeight: '700', paddingVertical: 8 }}>Terms of Service</Text></Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/legal/privacy' as Href)}><Text style={{ color: colors.primary, fontWeight: '700', paddingVertical: 8 }}>Privacy Policy</Text></Pressable>
      </AppCard>

      <AppCard>
        <Text style={styles.sectionTitle}>Account</Text>
        <Text style={styles.description}>
          Sign out of your account on this device.
        </Text>
        <Pressable style={styles.signOutButton} onPress={confirmSignOut}>
          <Text style={styles.signOutButtonText}>SIGN OUT</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/profile/delete-account' as Href)} style={{ borderWidth: 1, borderColor: colors.danger, padding: 14, borderRadius: 10, alignItems: 'center' }}>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>Delete account</Text>
        </Pressable>
      </AppCard>

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      padding: spacing.md,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
    },
    header: {
      marginBottom: spacing.sm,
    },
    screenTitle: {
      color: colors.text,
      fontSize: fontSize.screenTitle,
      fontWeight: '700',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: fontSize.body,
      marginTop: spacing.xs,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: fontSize.title,
      fontWeight: '600',
    },
    description: {
      color: colors.textSecondary,
      fontSize: fontSize.body,
    },
    appearanceOptions: {
      gap: spacing.sm,
    },
    appearanceOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      gap: spacing.md,
    },
    appearanceOptionSelected: {
      borderColor: colors.primary,
    },
    optionText: {
      flex: 1,
      gap: spacing.xs,
    },
    optionTitle: {
      color: colors.text,
      fontSize: fontSize.body,
      fontWeight: '600',
    },
    optionDescription: {
      color: colors.textSecondary,
      fontSize: fontSize.small,
    },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: colors.textSecondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOuterSelected: {
      borderColor: colors.primary,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    signOutButton: {
      backgroundColor: colors.danger,
      paddingVertical: spacing.md,
      borderRadius: 12,
      alignItems: 'center',
    },
    signOutButtonText: {
      color: colors.background,
      fontSize: fontSize.body,
      fontWeight: '700',
    },
    backButton: {
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    backButtonText: {
      color: colors.textSecondary,
      fontSize: fontSize.body,
      fontWeight: '600',
    },
    buttonPressed: {
      opacity: 0.75,
    },
  });
}
