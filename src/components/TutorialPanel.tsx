import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppearance } from '../context/AppearanceContext';
import { TUTORIAL_STEPS, type TutorialStep, useTutorial } from '../context/TutorialContext';

const content: Record<TutorialStep, { title: string; description: string }> = {
  home: { title: 'Welcome to Apollo Ultra', description: 'Tap Home to see your daily nutrition, activity and progress at a glance.' },
  food: { title: 'Track your nutrition', description: 'Tap Food to see your meals and daily nutrition totals.' },
  add: { title: 'Log something quickly', description: 'Tap the + button to explore quick actions. Close the menu when you are ready; no entries are required.' },
  workout: { title: 'Make every workout count', description: 'Tap Workouts to find strength sessions, runs, rides and your workout history.' },
  profile: { title: 'Make Apollo Ultra yours', description: 'Tap Profile to find personal information, goals and account settings.' },
  progress: { title: 'See how far you’ve come', description: 'Tap Progress in Profile to explore your trends and activity history.' },
  overview: { title: 'Manage your goals', description: 'Tap Overview in Profile. Your Fitness Goals and Nutrition Settings are available there.' },
  finish: { title: 'You’re ready to go', description: 'You can revisit this walkthrough anytime from Profile → Settings → App Tutorial.' },
};

export default function TutorialPanel() {
  const { colors } = useAppearance();
  const { step, advance, dismiss } = useTutorial();
  if (!step) return null;
  const index = TUTORIAL_STEPS.indexOf(step);
  const item = content[step];

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.top}>
        <View style={styles.count}>
          <Ionicons name="compass-outline" size={16} color={colors.primary} />
          <Text style={[styles.small, { color: colors.textSecondary }]}>App tour · {index + 1} of {TUTORIAL_STEPS.length}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={dismiss} hitSlop={8}>
          <Text style={[styles.small, { color: colors.primary }]}>Skip tour</Text>
        </Pressable>
      </View>
      <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {TUTORIAL_STEPS.map((key, i) => (
          <View key={key} style={[styles.segment, { backgroundColor: i <= index ? colors.primary : colors.border }]} />
        ))}
      </View>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, { color: colors.text }]}>{item.title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>{item.description}</Text>
      <View style={styles.bottom}>
        {step === 'finish' ? (
          <Pressable accessibilityRole="button" onPress={dismiss} style={[styles.finish, { backgroundColor: colors.primary }]}>
            <Text style={[styles.small, { color: colors.background }]}>Finish tour</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => advance(step)} hitSlop={8}>
            <Text style={[styles.small, { color: colors.primary }]}>Next without opening</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginHorizontal: 12, marginTop: 8, marginBottom: 6, borderWidth: 1, borderRadius: 16, padding: 12, gap: 7 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  small: { fontSize: 12, fontWeight: '700' },
  progress: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 3, borderRadius: 2 },
  title: { fontSize: 17, fontWeight: '800' },
  description: { fontSize: 13, lineHeight: 18 },
  bottom: { alignItems: 'flex-end', paddingTop: 2 },
  finish: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
});
