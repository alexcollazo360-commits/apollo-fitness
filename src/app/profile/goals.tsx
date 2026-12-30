import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppCard from '../../components/AppCard';
import PerformanceTargetsEditor from '../../components/PerformanceTargetsEditor';
import { fontSize, spacing, type ThemeColors } from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import { useDailyStepGoal } from '../../hooks/useDailySteps';

const FITNESS_GOALS = ['Lose Weight', 'Maintain Weight', 'Gain Weight'];
const ACTIVITY_LEVELS = ['Sedentary', 'Lightly Active', 'Moderately Active', 'Very Active'];

export default function GoalsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { profile, updateFitnessGoals } = useProfile();
  const { goal: savedStepGoal, goalLoading, setGoal: saveStepGoal } = useDailyStepGoal();
  const [goalWeight, setGoalWeight] = useState('');
  const [fitnessGoal, setFitnessGoal] = useState<string | null>(null);
  const [activityLevel, setActivityLevel] = useState<string | null>(null);
  const [stepGoal, setStepGoal] = useState('10000');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setGoalWeight(profile.goalWeight !== null ? String(profile.goalWeight) : '');
    setFitnessGoal(profile.fitnessGoal);
    setActivityLevel(profile.activityLevel);
  }, [profile]);

  useEffect(() => {
    if (!goalLoading) setStepGoal(String(savedStepGoal));
  }, [savedStepGoal, goalLoading]);

  async function handleSave() {
    const goalWeightValue = goalWeight.trim() === '' ? null : Number(goalWeight);
    if (goalWeightValue !== null && (!Number.isFinite(goalWeightValue) || goalWeightValue <= 0)) {
      Alert.alert('Invalid goal weight', 'Please enter a valid goal weight.');
      return;
    }
    const parsedSteps = Number(stepGoal.trim());
    if (!Number.isInteger(parsedSteps) || parsedSteps < 1000 || parsedSteps > 100000) {
      Alert.alert('Invalid step goal', 'Enter a whole number between 1,000 and 100,000 steps.');
      return;
    }
    setSaving(true);
    let success = false;
    try {
      success = await updateFitnessGoals({ goalWeight: goalWeightValue, fitnessGoal, activityLevel });
      if (success) await saveStepGoal(parsedSteps);
    } catch {
      success = false;
    } finally {
      setSaving(false);
    }
    if (!success) {
      Alert.alert('Unable to save', 'Your goals could not be fully updated. Please try again.');
      return;
    }
    router.back();
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.container, {
        paddingTop: insets.top + spacing.lg,
        paddingBottom: Math.max(insets.bottom, 10) + spacing.xxl,
      }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Update Goals</Text>
        <Text style={styles.subtitle}>Manage your daily steps, personal goals and performance targets.</Text>
      </View>

      <AppCard>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>GOAL WEIGHT (LB)</Text>
          <TextInput
            style={styles.input}
            value={goalWeight}
            onChangeText={setGoalWeight}
            keyboardType="decimal-pad"
            placeholder="200"
            placeholderTextColor={colors.textSecondary}
          />
        </View>
      </AppCard>

      <AppCard>
        <View style={styles.inputGroup}>
          <Text style={styles.sectionTitle}>Daily Steps Goal</Text>
          <Text style={styles.helperText}>Set your daily target for steps synced from Apple Health or Health Connect.</Text>
          <Text style={styles.label}>STEPS PER DAY</Text>
          <TextInput
            style={styles.input}
            value={stepGoal}
            onChangeText={setStepGoal}
            keyboardType="number-pad"
            placeholder="10000"
            placeholderTextColor={colors.textSecondary}
            editable={!goalLoading && !saving}
            maxLength={6}
          />
          <Text style={styles.helperText}>Between 1,000 and 100,000 steps. Default: 10,000.</Text>
        </View>
      </AppCard>

      <AppCard>
        <Text style={styles.sectionTitle}>Fitness Goal</Text>
        <View style={styles.optionGroup}>
          {FITNESS_GOALS.map((goal) => {
            const selected = fitnessGoal === goal;
            return (
              <Pressable
                key={goal}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[styles.optionButton, selected && styles.optionButtonSelected]}
                onPress={() => setFitnessGoal(goal)}
              >
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{goal}</Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard>
        <Text style={styles.sectionTitle}>Activity Level</Text>
        <View style={styles.optionGroup}>
          {ACTIVITY_LEVELS.map((level) => {
            const selected = activityLevel === level;
            return (
              <Pressable
                key={level}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[styles.optionButton, selected && styles.optionButtonSelected]}
                onPress={() => setActivityLevel(level)}
              >
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{level}</Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <PerformanceTargetsEditor disabled={saving} />

      <Pressable
        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={saving || goalLoading}
      >
        <Text style={styles.saveButtonText}>{saving ? 'SAVING...' : 'SAVE GOALS'}</Text>
      </Pressable>
      <Pressable style={styles.cancelButton} onPress={() => router.back()} disabled={saving}>
        <Text style={styles.cancelButtonText}>Cancel</Text>
      </Pressable>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
    header: { marginBottom: spacing.sm },
    screenTitle: { color: colors.text, fontSize: fontSize.screenTitle, fontWeight: '700' },
    subtitle: { color: colors.textSecondary, fontSize: fontSize.body, marginTop: spacing.xs },
    sectionTitle: { color: colors.text, fontSize: fontSize.title, fontWeight: '600', marginBottom: spacing.sm },
    inputGroup: { gap: spacing.sm },
    label: { color: colors.textSecondary, fontSize: fontSize.small, fontWeight: '600', letterSpacing: 1 },
    helperText: { color: colors.textSecondary, fontSize: fontSize.small, lineHeight: 18 },
    input: { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: spacing.md, paddingVertical: spacing.md, color: colors.text, fontSize: fontSize.body },
    optionGroup: { gap: spacing.sm },
    optionButton: { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingVertical: spacing.md, paddingHorizontal: spacing.md },
    optionButtonSelected: { borderColor: colors.primary },
    optionText: { color: colors.textSecondary, fontSize: fontSize.body, fontWeight: '600' },
    optionTextSelected: { color: colors.primary },
    saveButton: { backgroundColor: colors.primary, paddingVertical: spacing.md, borderRadius: 12, alignItems: 'center' },
    saveButtonDisabled: { opacity: 0.5 },
    saveButtonText: { color: colors.background, fontSize: fontSize.body, fontWeight: '700' },
    cancelButton: { paddingVertical: spacing.md, alignItems: 'center' },
    cancelButtonText: { color: colors.textSecondary, fontSize: fontSize.body, fontWeight: '600' },
  });
}
