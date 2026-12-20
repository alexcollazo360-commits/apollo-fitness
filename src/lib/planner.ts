export const PLAN_KINDS = ['strength', 'run', 'cycling', 'Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;
export type PlanKind = typeof PLAN_KINDS[number];
export const REPEAT_RULES = ['none', 'daily', 'weekly'] as const;
export type RepeatRule = typeof REPEAT_RULES[number];

export type PlanDraft = {
  kind: PlanKind;
  title: string;
  notes: string;
  startDate: string;
  localTime: string;
  repeatRule: RepeatRule;
  endDate: string | null;
};
export type ScheduledPlan = PlanDraft & { id: string };
export type PlanOccurrence = { plan: ScheduledPlan; date: string; key: string };

export function planKindLabel(kind: PlanKind) {
  return kind === 'strength' ? 'Strength' : kind === 'run' ? 'Running' : kind === 'cycling' ? 'Cycling' : kind;
}
export function mealKind(kind: PlanKind): kind is 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks' {
  return kind === 'Breakfast' || kind === 'Lunch' || kind === 'Dinner' || kind === 'Snacks';
}
export function localPlanDate(now = new Date()): string {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}
export function localPlanTime(now = new Date()): string {
  return [now.getHours(), now.getMinutes()].map(value => String(value).padStart(2, '0')).join(':');
}
function dayNumber(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '9999-12-31') return null;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return null;
  return timestamp / 86400000;
}
export function addPlanDays(date: string, offset: number) {
  const day = dayNumber(date);
  if (day === null) throw new Error('Invalid date');
  return new Date((day + offset) * 86400000).toISOString().slice(0, 10);
}
export function mondayOf(date: string) {
  const day = dayNumber(date);
  if (day === null) throw new Error('Invalid date');
  const offset = ((day - 4) % 7 + 7) % 7;
  return addPlanDays(date, -offset);
}
export function formatPlanDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString(undefined, { ...options, timeZone: 'UTC' });
}
export function formatPlanTime(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
export function validatePlan(draft: PlanDraft): string | null {
  if (!PLAN_KINDS.includes(draft.kind) || !REPEAT_RULES.includes(draft.repeatRule)) return 'Choose an activity and repeat option.';
  if (!draft.title.trim() || draft.title.trim().length > 100) return 'Enter a title up to 100 characters.';
  if (draft.notes.length > 500) return 'Notes must be 500 characters or fewer.';
  if (dayNumber(draft.startDate) === null) return 'Enter a real start date in YYYY-MM-DD format.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.localTime)) return 'Enter a valid 24-hour time (HH:MM).';
  if (draft.endDate !== null && (draft.repeatRule === 'none' || dayNumber(draft.endDate) === null || draft.endDate < draft.startDate)) return 'Choose an end date on or after the start date.';
  return null;
}
export function occursOn(plan: ScheduledPlan, date: string): boolean {
  const day = dayNumber(date);
  const start = dayNumber(plan.startDate);
  if (day === null || start === null || day < start || (plan.endDate && date > plan.endDate)) return false;
  if (plan.repeatRule === 'none') return day === start;
  if (plan.repeatRule === 'daily') return true;
  return (day - start) % 7 === 0;
}
export function occurrencesForDays(plans: ScheduledPlan[], start: string, days: number): PlanOccurrence[] {
  const result: PlanOccurrence[] = [];
  for (let index = 0; index < Math.min(Math.max(days, 0), 366); index++) {
    const date = addPlanDays(start, index);
    for (const plan of plans) {
      if (occursOn(plan, date)) result.push({ plan, date, key: plan.id + ':' + date });
    }
  }
  return result.sort((a, b) => (a.date + a.plan.localTime).localeCompare(b.date + b.plan.localTime) || a.plan.title.localeCompare(b.plan.title));
}
export function upcomingOccurrences(plans: ScheduledPlan[], now = new Date(), days = 7) {
  const date = localPlanDate(now);
  const time = localPlanTime(now);
  return occurrencesForDays(plans, date, days).filter(item => item.date > date || item.plan.localTime >= time);
}
