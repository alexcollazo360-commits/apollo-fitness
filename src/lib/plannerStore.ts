import { supabase } from './supabase';
import { isPlannedMealItem, validatePlan, type PlanDraft, type PlanKind, type RepeatRule, type ScheduledPlan } from './planner';

const FIELDS = 'id, kind, title, notes, start_date, local_time, repeat_rule, end_date, meal_items, workout_template_id';
const PAGE_SIZE = 200;
type PlanRow = {
  id: string; kind: PlanKind; title: string; notes: string; start_date: string;
  local_time: string; repeat_rule: RepeatRule; end_date: string | null; meal_items: unknown; workout_template_id: string | null;
};
function mapRow(row: PlanRow): ScheduledPlan {
  if (!Array.isArray(row.meal_items) || !row.meal_items.every(isPlannedMealItem)) throw new Error('Invalid meal plan data.');
  return { id: row.id, kind: row.kind, title: row.title, notes: row.notes, startDate: row.start_date,
    localTime: row.local_time.slice(0, 5), repeatRule: row.repeat_rule, endDate: row.end_date, mealItems: row.meal_items, workoutTemplateId: row.workout_template_id };
}
async function assertAccount(userId: string) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || session?.user.id !== userId) throw new Error('Your session has changed.');
}
export async function listPlans(userId: string): Promise<ScheduledPlan[]> {
  await assertAccount(userId);
  const rows = new Map<string, ScheduledPlan>();
  let lastId: string | null = null;
  while (true) {
    let query = supabase.from('scheduled_plans').select(FIELDS).eq('user_id', userId).order('id', { ascending: true }).limit(PAGE_SIZE);
    if (lastId !== null) query = query.gt('id', lastId);
    const { data, error } = await query;
    if (error) throw error;
    const page = (data ?? []) as unknown as PlanRow[];
    for (const row of page) rows.set(row.id, mapRow(row));
    if (page.length < PAGE_SIZE) break;
    lastId = page[page.length - 1].id;
  }
  await assertAccount(userId);
  return [...rows.values()];
}
export async function savePlan(userId: string, draft: PlanDraft, id?: string): Promise<ScheduledPlan> {
  const validation = validatePlan(draft);
  if (validation) throw new Error(validation);
  await assertAccount(userId);
  const fields = { kind: draft.kind, title: draft.title.trim(), notes: draft.notes.trim(),
    start_date: draft.startDate, local_time: draft.localTime, repeat_rule: draft.repeatRule, end_date: draft.endDate, meal_items: draft.mealItems ?? [], workout_template_id: draft.workoutTemplateId ?? null };
  const query = id
    ? supabase.from('scheduled_plans').update(fields).eq('user_id', userId).eq('id', id)
    : supabase.from('scheduled_plans').insert({ ...fields, user_id: userId });
  const { data, error } = await query.select(FIELDS).single();
  if (error || !data) throw error ?? new Error('Plan could not be saved.');
  return mapRow(data as unknown as PlanRow);
}
export async function deletePlan(userId: string, id: string): Promise<void> {
  await assertAccount(userId);
  const { data, error } = await supabase.from('scheduled_plans').delete().eq('user_id', userId).eq('id', id).select('id').single();
  if (error || !data) throw error ?? new Error('Plan could not be deleted.');
}
