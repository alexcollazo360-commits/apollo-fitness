import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppCard from '../components/AppCard';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { useWorkout } from '../context/WorkoutContext';
import { usePlans } from '../hooks/usePlans';
import { addPlanDays, formatPlanDate, formatPlanTime, localPlanDate, mealKind, mondayOf, occurrencesForDays, PLAN_KINDS, planKindLabel, REPEAT_RULES, validatePlan, type PlanDraft, type PlanKind, type ScheduledPlan } from '../lib/planner';
import { deletePlan, savePlan } from '../lib/plannerStore';
import { syncPlanReminders } from '../lib/reminders';

type Filter = 'all' | 'meal' | 'workout';

export default function PlannerScreen() {
  const { session } = useProfile();
  const { filter, date } = useLocalSearchParams<{ filter?: string; date?: string }>();
  const userId = session?.user.id;
  if (!userId) return null;
  const initialFilter = filter === 'meal' || filter === 'workout' ? filter : 'all';
  const initialDate = typeof date === 'string' && validatePlan({ kind: 'strength', title: 'Plan', notes: '', startDate: date, localTime: '12:00', repeatRule: 'none', endDate: null }) === null ? date : localPlanDate();
  return <AccountPlanner key={userId + ":" + initialDate + ":" + initialFilter} userId={userId} initialFilter={initialFilter} initialDate={initialDate} />;
}

function AccountPlanner({ userId, initialDate, initialFilter }: { userId: string; initialDate: string; initialFilter: Filter }) {
  const router = useRouter();
  const { ageBand } = useProfile();
  const { colors } = useAppearance();
  const insets = useSafeAreaInsets();
  const { activeWorkout } = useWorkout();
  const { plans, loading, error, refresh } = usePlans(userId);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<ScheduledPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const scroll = useRef<ScrollView>(null);

  const today = localPlanDate();
  const weekStart = mondayOf(selectedDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addPlanDays(weekStart, i));
  const visiblePlans = plans.filter(plan => filter === 'all' || (filter === 'meal' ? mealKind(plan.kind) : !mealKind(plan.kind)));
  const occurrences = occurrencesForDays(visiblePlans, weekStart, 7);
  const selected = occurrences.filter(item => item.date === selectedDate);

  function selectDate(date: string) {
    if (draft || deleteTarget || busy) return;
    setSelectedDate(date);
    setFailure('');
    setMessage('');
  }
  function openEditor(plan?: ScheduledPlan) {
    if (busy) return;
    setFailure(''); setMessage(''); setDeleteTarget(null);
    if (plan) {
      setEditingId(plan.id); setDraft({ ...plan });
    } else {
      const kind: PlanKind = filter === 'meal' ? 'Breakfast' : 'strength';
      setEditingId(undefined);
      setDraft({ kind, title: '', notes: '', startDate: selectedDate < today ? today : selectedDate, localTime: '08:00', repeatRule: 'none', endDate: null });
    }
    scroll.current?.scrollTo({ y: 0, animated: true });
  }
  function patchDraft(change: Partial<PlanDraft>) {
    setDraft(previous => previous ? { ...previous, ...change } : null);
    setFailure('');
  }
  async function submit() {
    if (!draft || lock.current) return;
    const validation = validatePlan(draft);
    if (validation) { setFailure(validation); return; }
    if (!editingId && draft.startDate < today) { setFailure('Choose today or a future start date.'); return; }
    lock.current = true; setBusy(true); setFailure('');
    try {
      const saved = await savePlan(userId, draft, editingId);
      setDraft(null); setEditingId(undefined);
      setSelectedDate(saved.startDate < today && saved.repeatRule !== 'none' ? selectedDate : saved.startDate);
      if ((filter === 'meal' && !mealKind(saved.kind)) || (filter === 'workout' && mealKind(saved.kind))) setFilter('all');
      setMessage('Plan saved.');
      await refresh();
      const sync = await syncPlanReminders(userId, saved.id);
      if (sync === 'error') setMessage('Plan saved. Reminder syncing failed; refresh reminders in Account Settings.');
    } catch { setFailure('Unable to save the plan. Please check your connection and try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function confirmDelete() {
    if (!deleteTarget || lock.current) return;
    lock.current = true; setBusy(true); setFailure('');
    try {
      await deletePlan(userId, deleteTarget.id);
      setDeleteTarget(null); setMessage('Plan deleted.');
      await refresh();
      const sync = await syncPlanReminders(userId, deleteTarget.id);
      if (sync === 'error') setMessage('Plan deleted. Reminder syncing failed; refresh reminders in Account Settings.');
    } catch { setFailure('Unable to delete the plan. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function openActivity(kind: PlanKind) {
    if (mealKind(kind)) router.push({ pathname: ageBand === 'teen' ? '/meal-journal' : '/food/add', params: { meal: kind } } as Href);
    else if (kind === 'strength') router.push(activeWorkout ? '/workout/strength' : '/workout/start');
    else router.push((kind === 'run' ? '/workout/run' : '/workout/cycling') as Href);
  }
  const fieldStyle = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceSecondary }];
  const buttonStyle = [styles.button, { borderColor: colors.border }];
  const muted = { color: colors.textSecondary };
  const text = { color: colors.text };
  const disabled = !!draft || !!deleteTarget || busy;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => { if (router.canGoBack()) router.back(); else router.replace(ageBand === 'teen' ? '/teen' as Href : '/(tabs)'); }} disabled={busy} hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, text]}>Planner</Text>
        <Pressable accessibilityRole="button" disabled={disabled || loading || error} onPress={() => openEditor()} style={{ opacity: disabled || loading || error ? 0.4 : 1 }}>
          <Ionicons name="add-circle-outline" size={29} color={colors.primary} accessibilityLabel="Add plan" />
        </Pressable>
      </View>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 30 }}>
        {message ? <Text accessibilityLiveRegion="polite" style={{ color: colors.primary, fontWeight: '700' }}>{message}</Text> : null}
        {failure ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{failure}</Text> : null}
        {draft ? (
          <AppCard>
            <Text style={[styles.title, text]}>{editingId ? 'Edit plan' : 'New plan'}</Text>
            {editingId && plans.some(plan => plan.id === editingId && plan.repeatRule !== 'none') && <Text style={muted}>Changes apply to the entire repeating series.</Text>}
            <Text style={[styles.label, text]}>Activity</Text>
            <View style={styles.chips}>
              {PLAN_KINDS.map(kind => (
                <Pressable key={kind} accessibilityRole="button" accessibilityState={{ selected: draft.kind === kind }} disabled={busy} onPress={() => patchDraft({ kind })}
                  style={[styles.chip, { borderColor: draft.kind === kind ? colors.primary : colors.border, backgroundColor: draft.kind === kind ? colors.surfaceSecondary : colors.surface }]}>
                  <Text style={{ color: draft.kind === kind ? colors.primary : colors.text, fontWeight: '600' }}>{planKindLabel(kind)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.label, text]}>Title</Text>
            <TextInput accessibilityLabel="Plan title" placeholder={mealKind(draft.kind) ? 'e.g. Chicken and rice' : 'e.g. Upper body'} placeholderTextColor={colors.textSecondary} style={fieldStyle} value={draft.title} onChangeText={title => patchDraft({ title })} maxLength={100} editable={!busy} />
            <Text style={[styles.label, text]}>Start date (YYYY-MM-DD)</Text>
            <TextInput accessibilityLabel="Start date" placeholder="YYYY-MM-DD" placeholderTextColor={colors.textSecondary} autoCapitalize="none" style={fieldStyle} value={draft.startDate} maxLength={10} onChangeText={startDate => patchDraft({ startDate })} editable={!busy} />
            <Text style={[styles.label, text]}>Time (24-hour HH:MM)</Text>
            <TextInput accessibilityLabel="Local time" placeholder="08:00" placeholderTextColor={colors.textSecondary} style={fieldStyle} value={draft.localTime} maxLength={5} onChangeText={localTime => patchDraft({ localTime })} editable={!busy} />
            <Text style={muted}>Times use your device's local time zone.</Text>
            <Text style={[styles.label, text]}>Repeat</Text>
            <View style={styles.chips}>
              {REPEAT_RULES.map(repeatRule => (
                <Pressable key={repeatRule} accessibilityRole="button" accessibilityState={{ selected: draft.repeatRule === repeatRule }} disabled={busy} onPress={() => patchDraft({ repeatRule, ...(repeatRule === 'none' ? { endDate: null } : {}) })}
                  style={[styles.chip, { borderColor: draft.repeatRule === repeatRule ? colors.primary : colors.border }]}>
                  <Text style={{ color: draft.repeatRule === repeatRule ? colors.primary : colors.text, fontWeight: '600' }}>{repeatRule === 'none' ? 'Once' : repeatRule === 'daily' ? 'Daily' : 'Weekly'}</Text>
                </Pressable>
              ))}
            </View>
            {draft.repeatRule !== 'none' && <>
              <Text style={[styles.label, text]}>End date (optional)</Text>
              <TextInput accessibilityLabel="End date" placeholder="YYYY-MM-DD" placeholderTextColor={colors.textSecondary} style={fieldStyle} value={draft.endDate ?? ''} maxLength={10} onChangeText={endDate => patchDraft({ endDate: endDate || null })} editable={!busy} />
              <Text style={muted}>{draft.repeatRule === 'weekly' ? 'Repeats on the start date’s weekday.' : 'Repeats every day.'} Leave the end date blank to keep repeating.</Text>
            </>}
            <Text style={[styles.label, text]}>Notes (optional)</Text>
            <TextInput accessibilityLabel="Notes" placeholder="Details or preparation" placeholderTextColor={colors.textSecondary} multiline style={[fieldStyle, { minHeight: 85, textAlignVertical: 'top' }]} value={draft.notes} maxLength={500} onChangeText={notes => patchDraft({ notes })} editable={!busy} />
            <View style={styles.row}>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setDraft(null); setFailure(''); }} style={[buttonStyle, { flex: 1 }]}>
                <Text style={[styles.label, text]}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={[buttonStyle, { flex: 1, borderColor: colors.primary, backgroundColor: colors.surfaceSecondary }]}>
                {busy ? <ActivityIndicator color={colors.primary} /> : <Text style={[styles.label, { color: colors.primary }]}>Save plan</Text>}
              </Pressable>
            </View>
          </AppCard>
        ) : deleteTarget ? (
          <AppCard>
            <Text style={[styles.title, text]}>Delete {deleteTarget.title}?</Text>
            <Text style={muted}>{deleteTarget.repeatRule !== 'none' ? 'This deletes the entire repeating series.' : 'This removes the scheduled item.'} Completed logs are not affected.</Text>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setDeleteTarget(null); setFailure(''); }} style={[buttonStyle, { flex: 1 }]}><Text style={[styles.label, text]}>Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void confirmDelete()} style={[buttonStyle, { flex: 1, borderColor: colors.danger }]}>{busy ? <ActivityIndicator color={colors.danger} /> : <Text style={[styles.label, { color: colors.danger }]}>Delete</Text>}</Pressable>
            </View>
          </AppCard>
        ) : (
          <>
            <AppCard>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <Pressable accessibilityRole="button" accessibilityLabel="Previous week" onPress={() => selectDate(addPlanDays(selectedDate, -7))} hitSlop={8}><Ionicons name="chevron-back" size={22} color={colors.primary} /></Pressable>
                <Text style={[styles.title, text]}>{formatPlanDate(weekStart, { month: 'short', day: 'numeric' })} – {formatPlanDate(weekDays[6], { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Next week" onPress={() => selectDate(addPlanDays(selectedDate, 7))} hitSlop={8}><Ionicons name="chevron-forward" size={22} color={colors.primary} /></Pressable>
              </View>
              <View style={[styles.row, { gap: 3 }]}>
                {weekDays.map(date => {
                  const isSelected = selectedDate === date;
                  const count = occurrences.filter(item => item.date === date).length;
                  return (
                    <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: isSelected }} accessibilityLabel={formatPlanDate(date, { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + count + ' plans'} onPress={() => selectDate(date)}
                      style={[styles.day, { backgroundColor: isSelected ? colors.surfaceSecondary : colors.surface, borderColor: isSelected || date === today ? colors.primary : colors.border }]}>
                      <Text style={{ color: isSelected ? colors.primary : colors.textSecondary, fontSize: 11 }}>{formatPlanDate(date, { weekday: 'short' }).slice(0, 3)}</Text>
                      <Text style={[styles.title, { color: isSelected ? colors.primary : colors.text }]}>{date.slice(-2)}</Text>
                      <Text style={{ fontSize: 11, color: count && !loading && !error ? colors.primary : colors.textSecondary }}>{loading || error || !count ? '–' : count}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable accessibilityRole="button" onPress={() => selectDate(today)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Jump to today</Text></Pressable>
            </AppCard>
            <View style={styles.chips}>
              {(['all', 'workout', 'meal'] as const).map(value => (
                <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === filter }} onPress={() => setFilter(value)} style={[styles.chip, { borderColor: value === filter ? colors.primary : colors.border, backgroundColor: colors.surface }]}>
                  <Text style={{ color: value === filter ? colors.primary : colors.text, fontWeight: '700' }}>{value === 'all' ? 'All' : value === 'workout' ? 'Workouts' : 'Meals'}</Text>
                </Pressable>
              ))}
            </View>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Text style={[styles.title, text]}>{formatPlanDate(selectedDate, { weekday: 'long', month: 'short', day: 'numeric' })}</Text>
              <Pressable accessibilityRole="button" disabled={loading || error} onPress={() => openEditor()}><Text style={{ color: colors.primary, fontWeight: '700', opacity: loading || error ? 0.4 : 1 }}>+ Add plan</Text></Pressable>
            </View>
            {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
              <AppCard><Text style={muted}>Could not load your schedule. Check your connection and try again.</Text><Pressable onPress={() => void refresh()} accessibilityRole="button"><Text style={{ color: colors.primary, fontWeight: '700' }}>Retry</Text></Pressable></AppCard>
            ) : selected.length === 0 ? (
              <AppCard><Text style={[styles.title, text]}>No plans for this day</Text><Text style={muted}>Add a meal or workout whenever you're ready.</Text></AppCard>
            ) : selected.map(({ plan, key, date }) => (
              <AppCard key={key}>
                <View style={styles.row}>
                  <Ionicons name={mealKind(plan.kind) ? 'restaurant-outline' : 'fitness-outline'} size={24} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, text]}>{plan.title}</Text>
                    <Text style={muted}>{formatPlanTime(plan.localTime)} · {planKindLabel(plan.kind)}{plan.repeatRule !== 'none' ? ' · ' + (plan.repeatRule === 'daily' ? 'Daily' : 'Weekly') : ''}</Text>
                  </View>
                </View>
                {plan.notes ? <Text style={muted}>{plan.notes}</Text> : null}
                <View style={[styles.row, { flexWrap: 'wrap' }]}>
                  {date === today && <Pressable accessibilityRole="button" onPress={() => openActivity(plan.kind)} style={[buttonStyle, { borderColor: colors.primary }]}><Text style={[styles.label, { color: colors.primary }]}>{mealKind(plan.kind) ? 'Log meal' : 'Start activity'}</Text></Pressable>}
                  <Pressable accessibilityRole="button" onPress={() => openEditor(plan)} style={buttonStyle}><Text style={[styles.label, text]}>Edit{plan.repeatRule !== 'none' ? ' series' : ''}</Text></Pressable>
                  <Pressable accessibilityRole="button" onPress={() => { setDeleteTarget(plan); setMessage(''); setFailure(''); scroll.current?.scrollTo({ y: 0, animated: true }); }} style={buttonStyle}><Text style={[styles.label, { color: colors.danger }]}>Delete</Text></Pressable>
                </View>
              </AppCard>
            ))}
            <Pressable accessibilityRole="button" onPress={() => router.push('/profile/notifications' as Href)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Reminder settings</Text></Pressable>
            <Text style={muted}>Plans are separate from your completed workout and food history. Log the actual activity when you're ready.</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  heading: { fontSize: 22, fontWeight: '800' },
  title: { fontSize: 16, fontWeight: '800' },
  label: { fontSize: 14, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
  input: { borderWidth: 1, borderRadius: 10, minHeight: 44, padding: 12, fontSize: 15 },
  day: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, gap: 3, paddingVertical: 10 },
  button: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
});
