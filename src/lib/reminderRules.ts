import { localPlanDate, mealKind, occurrencesForDays, type ScheduledPlan } from './planner';

export const REMINDER_LEADS = [0, 5, 15, 30, 60] as const;
export type ReminderLead = typeof REMINDER_LEADS[number];
export type ReminderPreferences = { meals: boolean; workouts: boolean; leadMinutes: ReminderLead };
export const DEFAULT_REMINDERS: ReminderPreferences = { meals: false, workouts: false, leadMinutes: 15 };
export const REMINDER_HORIZON_DAYS = 30;
export const MAX_PENDING_REMINDERS = 48;
export type ReminderStatus = { supported: boolean; allowed: boolean; canAskAgain: boolean; pending: number; preferences: ReminderPreferences };
export type ReminderSyncResult = 'ok' | 'unsupported' | 'error' | 'inactive';
export type ReminderTap = { userId: string; date: string; identifier: string };

export function parseReminderPreferences(raw: string | null): ReminderPreferences {
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== 'object') return { ...DEFAULT_REMINDERS };
    return {
      meals: value.meals === true,
      workouts: value.workouts === true,
      leadMinutes: REMINDER_LEADS.includes(value.leadMinutes) ? value.leadMinutes : DEFAULT_REMINDERS.leadMinutes,
    };
  } catch { return { ...DEFAULT_REMINDERS }; }
}

export function buildReminderQueue(plans: ScheduledPlan[], prefs: ReminderPreferences, now = new Date()) {
  const allowed = plans.filter(plan => mealKind(plan.kind) ? prefs.meals : prefs.workouts);
  // Include all days in the window; subtract the lead from the actual local
  // date/time, including when a reminder crosses midnight.
  return occurrencesForDays(allowed, localPlanDate(now), REMINDER_HORIZON_DAYS + 1)
    .map(item => {
      const [year, month, day] = item.date.split('-').map(Number);
      const [hour, minute] = item.plan.localTime.split(':').map(Number);
      const time = new Date(year, month - 1, day, hour, minute).getTime() - prefs.leadMinutes * 60000;
      return { key: item.key, date: item.date, planId: item.plan.id, time };
    })
    .filter(item => Number.isFinite(item.time) && item.time > now.getTime() + 1000)
    .sort((a, b) => a.time - b.time || a.key.localeCompare(b.key))
    .slice(0, MAX_PENDING_REMINDERS);
}
