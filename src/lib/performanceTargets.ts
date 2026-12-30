export const TARGET_KINDS = [
  { kind: 'lift_weight', label: 'Strength · Weight' },
  { kind: 'lift_reps', label: 'Strength · Reps' },
  { kind: 'run_distance', label: 'Run · Distance' },
  { kind: 'run_time', label: 'Run · Timed distance' },
  { kind: 'run_pace', label: 'Run · Average pace' },
  { kind: 'weekly_workouts', label: 'Weekly workouts' },
  { kind: 'weekly_minutes', label: 'Weekly training time' },
] as const;
export type TargetKind = typeof TARGET_KINDS[number]['kind'];
export type DistanceUnit = 'mi' | 'km';
export type TargetInput = {
  kind: TargetKind;
  exercise_name: string | null;
  target_value: number;
  target_distance_meters: number | null;
  distance_unit: DistanceUnit | null;
};
export type PerformanceTarget = TargetInput & { id: string; actual_value: number | null; updated_at: string };
export type TargetDraft = { kind: TargetKind; exercise: string; value: string; distance: string; unit: DistanceUnit };
export const emptyTargetDraft: TargetDraft = { kind: 'lift_weight', exercise: '', value: '', distance: '', unit: 'mi' };
const factor = (unit: DistanceUnit) => unit === 'mi' ? 1609.344 : 1000;
export const isLift = (kind: TargetKind) => kind === 'lift_weight' || kind === 'lift_reps';
export const isTimed = (kind: TargetKind) => kind === 'run_time' || kind === 'run_pace';
export const isWeekly = (kind: TargetKind) => kind === 'weekly_workouts' || kind === 'weekly_minutes';

function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
export function localTargetWeek(date = new Date()) {
  const monday = new Date(date);
  monday.setDate(monday.getDate() - (monday.getDay()+6)%7);
  return localDate(monday);
}
function decimal(value: string) {
  const input = value.trim();
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(input)) return NaN;
  return Number(input);
}
export function parseTargetTime(value: string) {
  const parts = value.trim().split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some(p => !/^\d+$/.test(p))) return NaN;
  const nums = parts.map(Number);
  if (nums.slice(1).some(n => n >= 60)) return NaN;
  return nums.reduce((total, n) => total * 60 + n, 0);
}
export function formatTargetTime(value: number) {
  const seconds = Math.max(0, Math.round(value));
  const h = Math.floor(seconds/3600);
  const m = Math.floor(seconds%3600/60);
  const s = String(seconds%60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2,'0')}:${s}` : `${m}:${s}`;
}
function concise(value: number, decimals = 2) {
  return Number(value.toFixed(decimals)).toString();
}
export function validateTargetDraft(draft: TargetDraft): TargetInput {
  const exercise = draft.exercise.trim();
  if (isLift(draft.kind) && (!exercise || exercise.length > 120)) throw new Error('Choose or enter the exact exercise name.');
  const value = isTimed(draft.kind) ? parseTargetTime(draft.value) : decimal(draft.value);
  if (!Number.isFinite(value) || value <= 0 || value > 100000000) throw new Error(isTimed(draft.kind) ? 'Enter a positive time as minutes:seconds or hours:minutes:seconds.' : 'Enter a positive target value.');
  if ((draft.kind === 'lift_reps' || draft.kind === 'weekly_workouts') && !Number.isInteger(value)) throw new Error('Enter a whole number.');
  const distance = draft.kind === 'run_time' ? decimal(draft.distance) * factor(draft.unit) : null;
  if (draft.kind === 'run_time' && (distance === null || !Number.isFinite(distance) || distance <= 0 || distance > 100000000)) throw new Error('Enter a positive target distance.');
  const canonical = draft.kind === 'run_distance' ? value * factor(draft.unit) : value;
  if (canonical > 100000000) throw new Error('The target is too large.');
  return { kind: draft.kind, exercise_name: isLift(draft.kind) ? exercise : null, target_value: canonical,
    target_distance_meters: distance, distance_unit: draft.kind === 'run_distance' || draft.kind === 'run_time' ? draft.unit : null };
}
export function draftFromTarget(target: PerformanceTarget): TargetDraft {
  const unit = target.distance_unit ?? 'mi';
  return { kind: target.kind, exercise: target.exercise_name ?? '', unit,
    value: isTimed(target.kind) ? formatTargetTime(target.target_value) : concise(target.kind === 'run_distance' ? target.target_value / factor(unit) : target.target_value, 6),
    distance: target.target_distance_meters === null ? '' : concise(target.target_distance_meters/factor(unit),6) };
}
export function targetTitle(t: PerformanceTarget) {
  if (isLift(t.kind)) return t.exercise_name ?? 'Exercise';
  if (t.kind === 'run_time') return `${concise((t.target_distance_meters ?? 0)/factor(t.distance_unit ?? 'mi'))} ${t.distance_unit ?? 'mi'} run`;
  if (t.kind === 'run_distance') return 'Longest run';
  if (t.kind === 'run_pace') return 'Average run pace';
  if (t.kind === 'weekly_workouts') return 'Weekly workouts';
  return 'Weekly training time';
}
export function targetDisplay(t: PerformanceTarget, value: number): { value: string; unit: string } {
  switch(t.kind) {
    case 'lift_weight': return { value: concise(value), unit: 'lb' };
    case 'lift_reps': return { value: concise(value), unit: 'reps' };
    case 'run_distance': return { value: concise(value/factor(t.distance_unit ?? 'mi')), unit: t.distance_unit ?? 'mi' };
    case 'run_pace': return { value: formatTargetTime(value), unit: '/mi' };
    case 'run_time': return { value: formatTargetTime(value), unit: '' };
    case 'weekly_workouts': return { value: concise(value), unit: 'sessions' };
    case 'weekly_minutes': return { value: concise(value,1), unit: 'min' };
  }
}
export function targetProgress(t: PerformanceTarget) {
  const actual = t.actual_value;
  if (actual === null || !Number.isFinite(actual) || actual < 0 || t.target_value <= 0) return { fraction: 0, reached: false };
  const lower = isTimed(t.kind);
  if (lower && actual <= 0) return { fraction: 0, reached: false };
  const ratio = lower ? t.target_value/actual : actual/t.target_value;
  const reached = lower ? actual <= t.target_value : actual >= t.target_value;
  return { fraction: Math.max(0, Math.min(1, ratio)), reached };
}
export function targetActualText(t: PerformanceTarget) {
  if (t.actual_value === null) return 'No qualifying log yet';
  const actual = targetDisplay(t, t.actual_value);
  return `${isWeekly(t.kind) ? 'This week' : 'Best'}: ${actual.value}${actual.unit ? ' ' + actual.unit : ''}`;
}
export function targetIcon(kind: TargetKind): 'barbell-outline' | 'walk-outline' | 'timer-outline' | 'calendar-outline' | 'time-outline' {
  if (isLift(kind)) return 'barbell-outline';
  if (kind === 'run_distance') return 'walk-outline';
  if (isTimed(kind)) return 'timer-outline';
  return kind === 'weekly_workouts' ? 'calendar-outline' : 'time-outline';
}
