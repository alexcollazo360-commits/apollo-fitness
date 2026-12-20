import { supabase } from './supabase';
import type { AchievementActivity } from './achievements';

const PAGE_SIZE = 200;
type HistoryRow = {
  id: string;
  logged_date?: string;
  workout_date?: string;
  run_date?: string;
  activity_type?: string | null;
};

// Separate lightweight queries avoid the food history's 500-row cap and
// workout detail queries. Always scope reads to the authenticated account.
async function readHistory(
  table: 'food_entries' | 'workouts' | 'run_entries',
  fields: string,
  userId: string
): Promise<HistoryRow[]> {
  const rows = new Map<string, HistoryRow>();
  let offset = 0;
  while (true) {
    let query = supabase.from(table).select(fields).eq('user_id', userId);
    if (table !== 'food_entries') query = query.not('completed_at', 'is', null);
    const { data, error } = await query.order('id', { ascending: true }).range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []) as unknown as HistoryRow[];
    for (const row of page) rows.set(row.id, row);
    if (page.length < PAGE_SIZE) break;
    offset += page.length;
  }
  return [...rows.values()];
}

export async function loadAchievementHistory(userId: string) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || session?.user.id !== userId) throw new Error('Your session has changed.');
  const [food, strength, cardio] = await Promise.all([
    readHistory('food_entries', 'id, logged_date', userId),
    readHistory('workouts', 'id, workout_date', userId),
    readHistory('run_entries', 'id, run_date, activity_type', userId),
  ]);
  const activities: AchievementActivity[] = [
    ...strength.map((row): AchievementActivity => ({ id: 'strength:' + row.id, date: row.workout_date ?? '', kind: 'strength' })),
    ...cardio.map((row): AchievementActivity => ({ id: 'cardio:' + row.id, date: row.run_date ?? '', kind: row.activity_type === 'cycling' ? 'cycling' : 'run' })),
  ];
  return { foodDates: food.map(row => row.logged_date ?? ''), activities };
}
