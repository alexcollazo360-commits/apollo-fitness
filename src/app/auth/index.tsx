import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';

export default function AuthIndex() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.content}>
        <View style={styles.brandRow}>
          <View style={[styles.mark, { backgroundColor: colors.primary }]}>
            <Ionicons name="pulse" size={28} color={colors.background} />
          </View>
          <Text style={[styles.brand, { color: colors.text }]}>APOLLO ULTRA</Text>
        </View>
        <View style={styles.hero}>
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
            Make every day count.
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Your workouts, meals and activity in one place.
          </Text>
          <View style={[styles.featurePanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {([
              ['barbell-outline', 'Train', 'Plan and record your workouts'],
              ['restaurant-outline', 'Fuel', 'Keep a record of your meals'],
              ['walk-outline', 'Move', 'Track your daily activity'],
            ] as const).map(([icon, title, description], index) => (
              <View key={title} style={[styles.feature, index !== 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                <View style={[styles.featureIcon, { backgroundColor: colors.background }]}>
                  <Ionicons name={icon} size={25} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.featureTitle, { color: colors.text }]}>{title}</Text>
                  <Text style={{ color: colors.textSecondary, lineHeight: 20 }}>{description}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        <View style={{ gap: 12 }}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/auth/signup')}
            style={({ pressed }) => [styles.primary, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[styles.buttonLabel, { color: colors.background }]}>Get started</Text>
            <Ionicons name="arrow-forward" size={20} color={colors.background} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/auth/login')}
            style={({ pressed }) => [styles.secondary, { borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[styles.buttonLabel, { color: colors.text }]}>I already have an account</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 24, alignItems: 'center' },
  content: { flex: 1, width: '100%', maxWidth: 440, gap: 32, justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 14, letterSpacing: 2.2, fontWeight: '800' },
  hero: { gap: 18, paddingVertical: 16 },
  heading: { fontSize: 44, fontWeight: '800', letterSpacing: -1.5, lineHeight: 49 },
  subtitle: { fontSize: 17, lineHeight: 25 },
  featurePanel: { borderRadius: 22, borderWidth: 1, paddingHorizontal: 16 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 17 },
  featureIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 17, fontWeight: '700' },
  primary: { minHeight: 56, borderRadius: 16, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 },
  secondary: { minHeight: 54, borderRadius: 16, borderWidth: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  buttonLabel: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
