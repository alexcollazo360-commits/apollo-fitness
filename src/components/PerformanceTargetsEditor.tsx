import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import AppCard from './AppCard';
import { exerciseLibrary } from '../constants/exercises';
import type { ThemeColors } from '../constants/theme';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { usePerformanceTargets } from '../hooks/usePerformanceTargets';
import { deletePerformanceTarget, savePerformanceTarget } from '../lib/performanceTargetStore';
import { TARGET_KINDS, emptyTargetDraft, isLift, isTimed, draftFromTarget, targetActualText, targetTitle,
  targetDisplay, validateTargetDraft, type PerformanceTarget, type TargetDraft, type TargetKind } from '../lib/performanceTargets';

export default function PerformanceTargetsEditor({ disabled = false }: { disabled?: boolean }) {
  const { session, ageBand } = useProfile();
  return session?.user.id && ageBand === 'adult'
    ? <AccountEditor key={session.user.id} userId={session.user.id} disabled={disabled} /> : null;
}

const hints: Record<TargetKind, string> = {
  lift_weight: 'Heaviest completed set for the selected exercise, in pounds.',
  lift_reps: 'Most repetitions in one completed set, regardless of weight.',
  run_distance: 'Longest completed running session.',
  run_time: 'Fastest total time for a completed run covering at least this distance. No estimated splits.',
  run_pace: 'Fastest average pace in minutes and seconds per mile, over a completed run.',
  weekly_workouts: 'Completed strength and cardio sessions this Monday–Sunday.',
  weekly_minutes: 'Total recorded training minutes this Monday–Sunday.',
};
const valueLabels: Record<TargetKind, string> = {
  lift_weight: 'Target weight (lb)', lift_reps: 'Target reps per set', run_distance: 'Target distance',
  run_time: 'Target time (mm:ss or h:mm:ss)', run_pace: 'Target pace (mm:ss per mile)',
  weekly_workouts: 'Sessions per week', weekly_minutes: 'Training minutes per week',
};
function AccountEditor({ userId, disabled }: { userId: string; disabled: boolean }) {
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { targets, loading, error, refresh } = usePerformanceTargets(userId);
  const [draft, setDraft] = useState<TargetDraft | null>(null);
  const [editId, setEditId] = useState<string | undefined>();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const lock = useRef(false);
  const blocked = busy || disabled;
  const matches = draft && isLift(draft.kind) && draft.exercise.trim()
    ? exerciseLibrary.filter(e => e.name.toLowerCase().includes(draft.exercise.trim().toLowerCase()) &&
      e.name.toLowerCase() !== draft.exercise.trim().toLowerCase()).slice(0,5) : [];
  const patch = (values: Partial<TargetDraft>) => setDraft(current => current ? { ...current, ...values } : current);
  function open(target?: PerformanceTarget) {
    setConfirmId(null); setMessage(null); setEditId(target?.id);
    setDraft(target ? draftFromTarget(target) : { ...emptyTargetDraft });
  }
  async function save() {
    if (!draft || lock.current || disabled) return;
    let input;
    try { input = validateTargetDraft(draft); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Check your target.'); return; }
    lock.current = true; setBusy(true); setMessage(null);
    try {
      await savePerformanceTarget(userId, input, editId);
      setDraft(null); setEditId(undefined); await refresh();
    } catch { setMessage('Could not save the target. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function remove(id: string) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(true); setMessage(null);
    try {
      await deletePerformanceTarget(userId, id);
      setConfirmId(null);
      if (editId === id) { setDraft(null); setEditId(undefined); }
      await refresh();
    } catch { setMessage('Could not remove the target. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return (
    <AppCard tone="tonal">
      <Text style={styles.title}>Performance Targets</Text>
      <Text style={styles.muted}>Choose goals that matter to you. Target changes save separately from your other fitness goals.</Text>
      {loading && <ActivityIndicator color={colors.primary} accessibilityLabel="Loading performance targets" />}
      {error && <View style={styles.row}><Text style={[styles.muted, styles.flex]}>Unable to load targets.</Text>
        <Pressable accessibilityRole="button" disabled={blocked} onPress={() => void refresh()} style={styles.action}><Text style={styles.actionText}>Retry</Text></Pressable>
      </View>}
      {!loading && !error && !targets.length && !draft && <Text style={styles.muted}>No performance targets yet.</Text>}
      {!error && targets.map(t => {
        const display = targetDisplay(t,t.target_value);
        return <View key={t.id} style={styles.listItem}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.label}>{targetTitle(t)} · {display.value}{display.unit ? ' ' + display.unit : ''}</Text>
              <Text style={styles.muted}>{targetActualText(t)}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={'Edit ' + targetTitle(t)} disabled={blocked}
              onPress={() => open(t)} style={styles.iconButton}><Ionicons name="pencil-outline" size={20} color={colors.primary} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + targetTitle(t)} disabled={blocked}
              onPress={() => { setConfirmId(t.id); setMessage(null); }} style={styles.iconButton}><Ionicons name="trash-outline" size={20} color={colors.danger} /></Pressable>
          </View>
          {confirmId === t.id && <View style={styles.row}>
            <Text style={[styles.muted, styles.flex]}>Remove this target?</Text>
            <Pressable accessibilityRole="button" disabled={blocked} onPress={() => setConfirmId(null)} style={styles.action}><Text style={styles.actionText}>Cancel</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={blocked} onPress={() => void remove(t.id)} style={styles.action}><Text style={styles.danger}>Remove</Text></Pressable>
          </View>}
        </View>;
      })}
      {!draft && !error && <Pressable accessibilityRole="button" disabled={blocked || loading} onPress={() => open()} style={styles.outline}>
        <Ionicons name="add" size={20} color={colors.primary} /><Text style={styles.actionText}>Add performance target</Text>
      </Pressable>}
      {draft && <View style={styles.form}>
        <Text style={styles.label}>{editId ? 'Edit target' : 'New target'}</Text>
        <Text style={styles.muted}>Target type</Text>
        <View style={styles.chips}>
          {TARGET_KINDS.map(({ kind, label }) => <Pressable key={kind} accessibilityRole="radio"
            accessibilityState={{ checked: draft.kind === kind }} disabled={blocked}
            onPress={() => { patch({ kind, value: '' }); setMessage(null); }}
            style={[styles.chip, draft.kind === kind && styles.selected]}>
            <Text style={styles.chipText}>{label}</Text>
          </Pressable>)}
        </View>
        <Text style={styles.muted}>{hints[draft.kind]}</Text>
        {isLift(draft.kind) && <>
          <Text style={styles.label}>Exercise name</Text>
          <TextInput style={styles.input} value={draft.exercise} onChangeText={exercise => patch({ exercise })}
            editable={!blocked} maxLength={120} placeholder="Search or enter logged exercise name" placeholderTextColor={colors.textSecondary} />
          {matches.map(e => <Pressable key={e.name} accessibilityRole="button" disabled={blocked}
            onPress={() => patch({exercise:e.name})} style={styles.suggestion}><Text style={styles.actionText}>{e.name}</Text><Text style={styles.muted}>{e.category}</Text></Pressable>)}
          <Text style={styles.muted}>Matches the name used in your workout logs.</Text>
        </>}
        {(draft.kind === 'run_distance' || draft.kind === 'run_time') && <View style={styles.chips}>
          {(['mi','km'] as const).map(unit => <Pressable key={unit} accessibilityRole="radio" accessibilityState={{ checked: draft.unit === unit }}
            disabled={blocked} onPress={() => patch({ unit })} style={[styles.chip, draft.unit === unit && styles.selected]}><Text style={styles.chipText}>{unit === 'mi' ? 'Miles' : 'Kilometers'}</Text></Pressable>)}
        </View>}
        {draft.kind === 'run_time' && <>
          <Text style={styles.label}>Target distance ({draft.unit})</Text>
          <TextInput style={styles.input} value={draft.distance} onChangeText={distance => patch({ distance })}
            editable={!blocked} keyboardType="decimal-pad" maxLength={12} placeholder="Distance" placeholderTextColor={colors.textSecondary} />
        </>}
        <Text style={styles.label}>{valueLabels[draft.kind]}{draft.kind === 'run_distance' ? ` (${draft.unit})` : ''}</Text>
        <TextInput style={styles.input} value={draft.value} onChangeText={value => patch({ value })}
          editable={!blocked} keyboardType={isTimed(draft.kind) ? 'default' : 'decimal-pad'} maxLength={16}
          placeholder={isTimed(draft.kind) ? 'mm:ss' : 'Target value'} placeholderTextColor={colors.textSecondary} />
        <Pressable accessibilityRole="button" disabled={blocked || error} onPress={() => void save()} style={[styles.primary, blocked && { opacity: 0.5 }]}>
          <Text style={styles.primaryText}>{busy ? 'Saving…' : 'Save target'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={blocked} style={styles.action} onPress={() => { setDraft(null); setEditId(undefined); setMessage(null); }}>
          <Text style={styles.actionText}>Cancel target editing</Text>
        </Pressable>
      </View>}
      {message && <Text accessibilityRole="alert" style={styles.danger}>{message}</Text>}
    </AppCard>
  );
}
function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    title: { color: colors.text, fontSize: 20, fontWeight: '600' },
    muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
    label: { color: colors.text, fontSize: 15, fontWeight: '600' },
    flex: { flex: 1, gap: 3 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    listItem: { backgroundColor: colors.surface, borderRadius: 12, padding: 12, gap: 8 },
    iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    action: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
    actionText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
    danger: { color: colors.danger, fontSize: 13, fontWeight: '600' },
    outline: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    form: { backgroundColor: colors.surface, borderRadius: 12, padding: 12, gap: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
    selected: { borderColor: colors.primary, backgroundColor: colors.accentSurface },
    chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
    input: { color: colors.text, fontSize: 16, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, borderRadius: 10, minHeight: 48, paddingHorizontal: 12 },
    suggestion: { minHeight: 44, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    primary: { minHeight: 48, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: colors.onPrimary, fontSize: 16, fontWeight: '600' },
  });
}
