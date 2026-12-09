import { useRouter } from 'expo-router';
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
        <Text style={styles.sectionTitle}>Account</Text>
        <Text style={styles.description}>
          Sign out of your account on this device.
        </Text>
        <Pressable style={styles.signOutButton} onPress={confirmSignOut}>
          <Text style={styles.signOutButtonText}>SIGN OUT</Text>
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
      padding: spacing.lg,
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
      color: '#FFFFFF',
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
