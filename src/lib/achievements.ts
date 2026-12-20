// Date-only arithmetic uses UTC day numbers to avoid daylight-saving gaps.
// "Today" is the local calendar date on the device, not the UTC date.
export function localAchievementDate(now = new Date()): string {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

function dayNumber(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return null;
  return Math.floor(timestamp / 86400000);
}

// January 5, 1970 (day number 4) was a Monday.
function weekNumber(day: number): number {
  return Math.floor((day - 4) / 7);
}

function streaks(values: Iterable<number>, currentPeriod: number) {
  const sorted = [...new Set(values)].filter(value => value <= currentPeriod).sort((a, b) => a - b);
  let longest = 0;
  let consecutive = 0;
  let previous: number | undefined;
  for (const value of sorted) {
    consecutive = previous !== undefined && value === previous + 1 ? consecutive + 1 : 1;
    longest = Math.max(longest, consecutive);
    previous = value;
  }
  // The open day/week may still be completed without breaking the streak.
  const current = previous === currentPeriod || previous === currentPeriod - 1 ? consecutive : 0;
  return { current, longest, completedCurrent: previous === currentPeriod };
}

export type AchievementActivity = { id: string; date: string; kind: 'strength' | 'run' | 'cycling' };
export type Achievement = { id: string; title: string; description: string; value: number; target: number };

export function calculateAchievements(
  foodDates: string[],
  activities: AchievementActivity[],
  today: string
) {
  const todayNumber = dayNumber(today);
  if (todayNumber === null) throw new Error('Invalid calendar date');
  const nutritionDays = new Set<number>();
  for (const date of foodDates) {
    const day = dayNumber(date);
    if (day !== null && day <= todayNumber) nutritionDays.add(day);
  }
  const unique = new Map<string, AchievementActivity>();
  const workoutWeeks = new Set<number>();
  for (const activity of activities) {
    const day = dayNumber(activity.date);
    if (day === null || day > todayNumber || unique.has(activity.id)) continue;
    unique.set(activity.id, activity);
    workoutWeeks.add(weekNumber(day));
  }
  const nutrition = streaks(nutritionDays, todayNumber);
  const workouts = streaks(workoutWeeks, weekNumber(todayNumber));
  const count = (kind: AchievementActivity['kind']) => [...unique.values()].filter(item => item.kind === kind).length;
  const badges: Achievement[] = [
    { id: 'food-first', title: 'First Food Log', description: 'Log food on 1 day', value: nutritionDays.size, target: 1 },
    { id: 'food-3', title: 'Getting Into a Rhythm', description: 'Log food 3 days in a row', value: nutrition.longest, target: 3 },
    { id: 'food-7', title: 'One Week of Logging', description: 'Log food 7 days in a row', value: nutrition.longest, target: 7 },
    { id: 'food-30', title: 'Consistent Logger', description: 'Log food 30 days in a row', value: nutrition.longest, target: 30 },
    { id: 'strength-first', title: 'First Strength Workout', description: 'Complete 1 lifting session', value: count('strength'), target: 1 },
    { id: 'run-first', title: 'First Run', description: 'Complete 1 run', value: count('run'), target: 1 },
    { id: 'cycling-first', title: 'First Ride', description: 'Complete 1 cycling session', value: count('cycling'), target: 1 },
    { id: 'workouts-10', title: 'Ten Sessions', description: 'Complete 10 workouts of any type', value: unique.size, target: 10 },
    { id: 'workouts-25', title: 'Twenty-Five Sessions', description: 'Complete 25 workouts of any type', value: unique.size, target: 25 },
    { id: 'weeks-4', title: 'Four Active Weeks', description: 'Complete a workout in 4 consecutive weeks', value: workouts.longest, target: 4 },
    { id: 'weeks-12', title: 'Twelve Active Weeks', description: 'Complete a workout in 12 consecutive weeks', value: workouts.longest, target: 12 },
  ];
  return { nutrition, workouts, badges };
}
