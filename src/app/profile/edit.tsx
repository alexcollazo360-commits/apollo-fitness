import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useProfilePhoto } from '../../hooks/useProfilePhoto';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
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
  const { session, ageBand } = useProfile();
  return <EditProfileForm key={`${session?.user.id ?? 'signed-out'}:${ageBand ?? 'unknown'}`}
    userId={ageBand === 'adult' ? session?.user.id : undefined} />;
}

function EditProfileForm({ userId }: { userId?: string }) {
  const photo = useProfilePhoto(userId);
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

  const initials = (displayName.trim() || profile?.displayName || 'AU')
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part[0].toUpperCase()).join('') || 'AU';
  const formBusy = saving || photo.busy;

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

      {!!userId && (
        <AppCard tone="tonal">
          <Text style={styles.sectionTitle}>Profile photo</Text>
          <View style={styles.photoHeader}>
            <View style={styles.avatar}>
              {photo.url ? (
                <Image source={{ uri: photo.url }} style={styles.avatarImage} contentFit="cover"
                  cachePolicy="none" accessibilityLabel="Profile photo" />
              ) : (
                <Text style={styles.avatarInitials}>{initials}</Text>
              )}
              {(photo.busy || photo.checking) && (
                <View style={styles.avatarLoading}><ActivityIndicator color={colors.primary} /></View>
              )}
            </View>
            <View style={styles.photoActions}>
              <Pressable accessibilityRole="button" disabled={formBusy || photo.checking}
                onPress={() => void photo.change()} style={styles.photoAction}>
                <Ionicons name="image-outline" size={19} color={colors.primary} />
                <Text style={styles.photoActionText}>{photo.url ? 'Change photo' : 'Choose photo'}</Text>
              </Pressable>
              {(photo.url || photo.error) && (
                <Pressable accessibilityRole="button" disabled={formBusy || photo.checking}
                  onPress={() => void photo.remove()} style={styles.photoAction}>
                  <Ionicons name="trash-outline" size={19} color={colors.danger} />
                  <Text style={[styles.photoActionText, { color: colors.danger }]}>Remove photo</Text>
                </Pressable>
              )}
            </View>
          </View>
          <Text style={styles.photoDescription}>Private to your account. Photo changes save immediately.</Text>
          {photo.error && (
            <>
              <Text accessibilityRole="alert" style={styles.photoError}>{photo.error}</Text>
              <Pressable accessibilityRole="button" disabled={formBusy} onPress={() => void photo.refresh()} style={styles.photoAction}>
                <Ionicons name="refresh-outline" size={19} color={colors.primary} />
                <Text style={styles.photoActionText}>Refresh photo</Text>
              </Pressable>
            </>
          )}
        </AppCard>
      )}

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
            disabled={formBusy}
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
          formBusy &&
            styles.saveButtonDisabled,
        ]}
        onPress={handleSave}
        disabled={formBusy}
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
        disabled={formBusy}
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

    photoHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.surface,
      borderWidth: 2, borderColor: colors.border, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    avatarImage: { width: '100%', height: '100%' },
    avatarInitials: { color: colors.text, fontSize: 26, fontWeight: '700' },
    avatarLoading: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    photoActions: { flex: 1 },
    photoAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
    photoActionText: { color: colors.primary, fontSize: fontSize.body, fontWeight: '600' },
    photoDescription: { color: colors.textSecondary, fontSize: fontSize.small },
    photoError: { color: colors.danger, fontSize: fontSize.small },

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
