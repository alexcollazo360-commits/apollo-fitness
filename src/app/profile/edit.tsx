import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppCard from '../../components/AppCard';
import {
  type ThemeColors,
  fontSize,
  spacing,
} from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import { useProgress } from '../../context/ProgressContext';

export default function EditProfileScreen() {
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    profile,
    updatePersonalInfo,
  } = useProfile();
  const { currentWeight, loading: weightLoading } = useProgress();

  const [
    displayName,
    setDisplayName,
  ] = useState('');

  const [
    heightFeet,
    setHeightFeet,
  ] = useState('');

  const [
    heightInches,
    setHeightInches,
  ] = useState('');

  const [
    saving,
    setSaving,
  ] = useState(false);

  useEffect(() => {
    if (!profile) {
      return;
    }

    setDisplayName(
      profile.displayName ?? ''
    );

    if (
      profile.heightInches !== null
    ) {
      const feet = Math.floor(
        profile.heightInches / 12
      );

      const inches =
        profile.heightInches % 12;

      setHeightFeet(
        String(feet)
      );

      setHeightInches(
        String(inches)
      );
    } else {
      setHeightFeet('');
      setHeightInches('');
    }

  }, [profile]);

  async function handleSave() {
    const trimmedName =
      displayName.trim();

    if (!trimmedName) {
      Alert.alert(
        'Invalid name',
        'Please enter your name.'
      );

      return;
    }

    const feetValue =
      heightFeet.trim() === ''
        ? null
        : Number(heightFeet);

    const inchesValue =
      heightInches.trim() === ''
        ? null
        : Number(heightInches);

    if (
      feetValue !== null &&
      (!Number.isFinite(
        feetValue
      ) ||
        feetValue < 0)
    ) {
      Alert.alert(
        'Invalid height',
        'Please enter a valid number of feet.'
      );

      return;
    }

    if (
      inchesValue !== null &&
      (!Number.isFinite(
        inchesValue
      ) ||
        inchesValue < 0 ||
        inchesValue >= 12)
    ) {
      Alert.alert(
        'Invalid height',
        'Inches must be between 0 and 11.'
      );

      return;
    }

    let totalHeightInches:
      | number
      | null = null;

    if (
      feetValue !== null ||
      inchesValue !== null
    ) {
      totalHeightInches =
        (feetValue ?? 0) * 12 +
        (inchesValue ?? 0);

      if (
        totalHeightInches <= 0
      ) {
        Alert.alert(
          'Invalid height',
          'Please enter a valid height.'
        );

        return;
      }
    }

    setSaving(true);

    const success =
      await updatePersonalInfo({
        displayName:
          trimmedName,
        heightInches:
          totalHeightInches,
      });

    setSaving(false);

    if (!success) {
      Alert.alert(
        'Unable to save',
        'Your profile information could not be updated.'
      );

      return;
    }

    router.back();
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.container,
        {
          paddingTop:
            insets.top +
            spacing.lg,
          paddingBottom:
            Math.max(
              insets.bottom,
              10
            ) +
            spacing.xxl,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text
          style={
            styles.screenTitle
          }
        >
          Edit Profile
        </Text>

        <Text
          style={styles.subtitle}
        >
          Update your personal
          fitness information.
        </Text>
      </View>

      <AppCard>
        <View
          style={
            styles.inputGroup
          }
        >
          <Text
            style={styles.label}
          >
            NAME
          </Text>

          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={
              setDisplayName
            }
            placeholder="Your name"
            placeholderTextColor={
              colors.textSecondary
            }
            autoCapitalize="words"
            autoCorrect={false}
          />
        </View>

        <Text
          style={
            styles.sectionTitle
          }
        >
          Height
        </Text>

        <View
          style={styles.heightRow}
        >
          <View
            style={
              styles.heightInput
            }
          >
            <Text
              style={styles.label}
            >
              FEET
            </Text>

            <TextInput
              style={styles.input}
              value={heightFeet}
              onChangeText={
                setHeightFeet
              }
              keyboardType="numeric"
              placeholder="5"
              placeholderTextColor={
                colors.textSecondary
              }
            />
          </View>

          <View
            style={
              styles.heightInput
            }
          >
            <Text
              style={styles.label}
            >
              INCHES
            </Text>

            <TextInput
              style={styles.input}
              value={heightInches}
              onChangeText={
                setHeightInches
              }
              keyboardType="numeric"
              placeholder="11"
              placeholderTextColor={
                colors.textSecondary
              }
            />
          </View>
        </View>

        <View
          style={
            styles.inputGroup
          }
        >
          <Text
            style={styles.label}
          >
            CURRENT WEIGHT (LB)
          </Text>

          <Text style={styles.input}>
            {weightLoading ? 'Loading…' : currentWeight !== null
              ? `${currentWeight} lbs`
              : 'Not set'}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => router.navigate({
              pathname: '/(tabs)/profile',
              params: { section: 'progress' },
            })}
          >
            <Text style={styles.weightLink}>Log or edit weight in Progress</Text>
          </Pressable>
        </View>
      </AppCard>

      <Pressable
        style={[
          styles.saveButton,
          saving &&
            styles.saveButtonDisabled,
        ]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text
          style={
            styles.saveButtonText
          }
        >
          {saving
            ? 'SAVING...'
            : 'SAVE PROFILE'}
        </Text>
      </Pressable>

      <Pressable
        style={
          styles.cancelButton
        }
        onPress={() =>
          router.back()
        }
        disabled={saving}
      >
        <Text
          style={
            styles.cancelButtonText
          }
        >
          Cancel
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor:
        colors.background,
    },

    container: {
      padding: spacing.lg,
      paddingBottom:
        spacing.xxl,
      gap: spacing.md,
    },

    header: {
      marginBottom:
        spacing.sm,
    },

    screenTitle: {
      color: colors.text,
      fontSize:
        fontSize.screenTitle,
      fontWeight: '700',
    },

    subtitle: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.body,
      marginTop:
        spacing.xs,
    },

    sectionTitle: {
      color: colors.text,
      fontSize:
        fontSize.title,
      fontWeight: '600',
    },

    heightRow: {
      flexDirection: 'row',
      gap: spacing.md,
    },

    heightInput: {
      flex: 1,
      gap: spacing.sm,
    },

    inputGroup: {
      gap: spacing.sm,
    },

    label: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.small,
      fontWeight: '600',
      letterSpacing: 1,
    },

    input: {
      backgroundColor:
        colors.surfaceSecondary,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal:
        spacing.md,
      paddingVertical:
        spacing.md,
      color: colors.text,
      fontSize:
        fontSize.body,
    },

    weightLink: {
      color: colors.primary,
      fontSize: fontSize.body,
      fontWeight: '600',
      paddingVertical: spacing.xs,
    },

    saveButton: {
      backgroundColor:
        colors.primary,
      paddingVertical:
        spacing.md,
      borderRadius: 12,
      alignItems: 'center',
    },

    saveButtonDisabled: {
      opacity: 0.5,
    },

    saveButtonText: {
      color:
        colors.background,
      fontSize:
        fontSize.body,
      fontWeight: '700',
    },

    cancelButton: {
      paddingVertical:
        spacing.md,
      alignItems: 'center',
    },

    cancelButtonText: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.body,
      fontWeight: '600',
    },
  });
}
