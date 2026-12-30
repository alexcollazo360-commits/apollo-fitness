import { supabase } from './supabase';
import { localTargetWeek, TARGET_KINDS, type PerformanceTarget, type TargetInput } from './performanceTargets';

async function requireAccount(userId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error('Your session has changed.');
}
export async function loadPerformanceTargets(userId: string, weekStart = localTargetWeek()): Promise<PerformanceTarget[]> {
  await requireAccount(userId);
  const { data, error } = await supabase.rpc('apollo_performance_target_progress', { p_week_start: weekStart });
  if (error) throw error;
  await requireAccount(userId);
  return (data ?? []).map((row: any): PerformanceTarget => {
    if (!TARGET_KINDS.some(t => t.kind === row.kind)) throw new Error('Unknown target type.');
    const number = (v: unknown) => v == null ? null : Number(v);
    return { ...row, target_value: Number(row.target_value), actual_value: number(row.actual_value),
      target_distance_meters: number(row.target_distance_meters) };
  });
}
export async function savePerformanceTarget(userId: string, input: TargetInput, id?: string) {
  await requireAccount(userId);
  const table = supabase.from('apollo_performance_targets');
  const query = id
    ? table.update({ ...input, updated_at: new Date().toISOString() }).eq('id', id).eq('user_id', userId)
    : table.insert({ ...input, user_id: userId });
  const { data, error } = await query.select('id').single();
  if (error || !data) throw error ?? new Error('Could not save target.');
}
export async function deletePerformanceTarget(userId: string, id: string) {
  await requireAccount(userId);
  const { data, error } = await supabase.from('apollo_performance_targets').delete()
    .eq('id', id).eq('user_id', userId).select('id').single();
  if (error || !data) throw error ?? new Error('Could not remove target.');
}
