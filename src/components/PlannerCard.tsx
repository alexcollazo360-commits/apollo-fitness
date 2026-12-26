import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import AppCard from './AppCard';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { usePlans } from '../hooks/usePlans';
import { formatPlanDate, formatPlanTime, localPlanDate, mealKind, upcomingOccurrences } from '../lib/planner';

type Filter = 'all' | 'meal' | 'workout';

export default function PlannerCard({ filter = 'all' }: { filter?: Filter }) {
  const { session } = useProfile();
  const userId = session?.user.id;
  if (!userId) return null;
  return filter === 'all' ? <UpcomingPlans key={userId} userId={userId} /> : <PlannerLink filter={filter} />;
}

function PlannerLink({ filter }: { filter: Filter }) {
  const router = useRouter();
  const label = filter === 'meal' ? 'Meal planner' : filter === 'workout' ? 'Workout planner' : 'Open planner';
  return <SectionNavigationCard label={label} icon="calendar-outline"
    onPress={() => router.push({ pathname: '/planner', params: { filter } } as Href)} />;
}

export function SectionNavigationCard({ label, icon, onPress }: {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}) {
  const { colors } = useAppearance();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.link, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={[styles.title, { flex: 1, color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}
function UpcomingPlans({ userId }: { userId: string }) {
  const { colors } = useAppearance();
  const router = useRouter();
  const { plans, loading, error, refresh } = usePlans(userId);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const upcoming = upcomingOccurrences(plans, now).slice(0, 3);
  return (
    <AppCard>
      <Pressable accessibilityRole="button" onPress={() => router.push('/planner' as Href)} style={styles.row}>
        <Ionicons name="calendar-outline" size={22} color={colors.primary} />
        <Text style={[styles.title, { flex: 1, color: colors.text }]}>Upcoming plans</Text>
        <Text style={[styles.action, { color: colors.primary }]}>Planner</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </Pressable>
      {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
        <Pressable accessibilityRole="button" onPress={() => void refresh()}>
          <Text style={{ color: colors.textSecondary }}>Couldn't load plans. Tap to retry.</Text>
        </Pressable>
      ) : upcoming.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Nothing scheduled in the next 7 days.</Text>
      ) : upcoming.map(item => (
        <Pressable key={item.key} accessibilityRole="button" onPress={() => router.push({ pathname: '/planner', params: { date: item.date } } as Href)} style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: 10 }]}>
          <Ionicons name={mealKind(item.plan.kind) ? 'restaurant-outline' : 'fitness-outline'} size={19} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{item.plan.title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{item.date === localPlanDate(now) ? 'Today' : formatPlanDate(item.date, { weekday: 'short', month: 'short', day: 'numeric' })} · {formatPlanTime(item.plan.localTime)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        </Pressable>
      ))}
    </AppCard>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 15, borderWidth: 1, borderRadius: 14 },
  title: { fontSize: 15, fontWeight: '700' },
  action: { fontSize: 13, fontWeight: '700' },
});
