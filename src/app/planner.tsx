import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppCard from '../components/AppCard';
import SecondaryPageHeader from '../components/SecondaryPageHeader';
import { SectionNavigationCard } from '../components/PlannerCard';
import DateTimeField from '../components/DateTimeField';
import PlannedMealItems from '../components/PlannedMealItems';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { useWorkout } from '../context/WorkoutContext';
import { usePlans } from '../hooks/usePlans';
import { addPlanDays, formatPlanDate, formatPlanTime, localPlanDate, mealKind, mealItemCalories, mondayOf, occurrencesForDays, plannedNutritionForDate, PLAN_KINDS, planKindLabel, REPEAT_RULES, validatePlan, type PlanDraft, type PlanKind, type ScheduledPlan } from '../lib/planner';
import { deletePlan, savePlan } from '../lib/plannerStore';
import { syncPlanReminders } from '../lib/reminders';

type Filter = 'all' | 'meal' | 'workout';

export default function PlannerScreen() {
  const { session } = useProfile();
  const { filter, date, templateId } = useLocalSearchParams<{ filter?: string; date?: string; templateId?: string }>();
  const userId = session?.user.id;
  if (!userId) return null;
  const initialFilter = filter === 'meal' || filter === 'workout' ? filter : 'all';
  const initialDate = typeof date === 'string' && validatePlan({ kind: 'strength', title: 'Plan', notes: '', startDate: date, localTime: '12:00', repeatRule: 'none', endDate: null }) === null ? date : localPlanDate();
  return <AccountPlanner key={userId + ":" + initialDate + ":" + initialFilter + ":" + (templateId ?? "")} userId={userId} initialFilter={initialFilter} initialDate={initialDate} initialTemplateId={typeof templateId === "string" ? templateId : undefined} />;
}

function AccountPlanner({ userId, initialDate, initialFilter, initialTemplateId }: { userId: string; initialDate: string; initialFilter: Filter; initialTemplateId?: string }) {
  const router = useRouter();
  const { ageBand, profile } = useProfile();
  const adult = ageBand === 'adult';
  const calorieTarget = adult && profile && profile.id === userId && Number.isFinite(profile.dailyCalorieTarget) && profile.dailyCalorieTarget > 0 ? profile.dailyCalorieTarget : null;
  const { colors } = useAppearance();
  const insets = useSafeAreaInsets();
  const { activeWorkout, workoutTemplates, templatesLoading, loading: workoutLoading,
    startWorkoutFromTemplate, loadWorkoutTemplates, clearActiveWorkout } = useWorkout();
  const ongoingWorkout = !!activeWorkout && !activeWorkout.completedAt;
  const { plans, loading, error, refresh } = usePlans(userId);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [draft, setDraft] = useState<PlanDraft | null>(() => {
    const template = initialFilter === 'workout' && initialTemplateId
      ? workoutTemplates.find(item => item.id === initialTemplateId) : undefined;
    if (!template) return null;
    const today = localPlanDate();
    return { kind: 'strength', title: template.name.slice(0, 100), notes: '', startDate: initialDate < today ? today : initialDate,
      localTime: '08:00', repeatRule: 'none', endDate: null, mealItems: [], workoutTemplateId: template.id };
  });
  const [editingId, setEditingId] = useState<string | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<ScheduledPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const scroll = useRef<import('react-native').ScrollViewInstance>(null);

  const today = localPlanDate();
  const weekStart = mondayOf(selectedDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addPlanDays(weekStart, i));
  const visiblePlans = plans.filter(plan => filter === 'all' || (filter === 'meal' ? mealKind(plan.kind) : !mealKind(plan.kind)));
  const occurrences = occurrencesForDays(visiblePlans, weekStart, 7);
  const selected = occurrences.filter(item => item.date === selectedDate);
  const dailyNutrition = adult && !loading && !error ? plannedNutritionForDate(plans, selectedDate) : null;
  const draftNutrition = adult && draft && mealKind(draft.kind) && !loading && !error && /^\d{4}-\d{2}-\d{2}$/.test(draft.startDate)
    ? plannedNutritionForDate(plans, draft.startDate, editingId) : null;

  function selectDate(date: string) {
    if (draft || deleteTarget || busy) return;
    setSelectedDate(date);
    setFailure('');
    setMessage('');
  }
  function openEditor(plan?: ScheduledPlan) {
    if (busy || lock.current || draft || deleteTarget) return;
    setFailure(''); setMessage(''); setDeleteTarget(null);
    if (plan) {
      setEditingId(plan.id); setDraft({ ...plan });
    } else {
      const kind: PlanKind = filter === 'meal' ? 'Breakfast' : 'strength';
      setEditingId(undefined);
      setDraft({ kind, title: '', notes: '', startDate: selectedDate < today ? today : selectedDate, localTime: '08:00', repeatRule: 'none', endDate: null, mealItems: [], workoutTemplateId: null });
    }
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  // The editor and delete prompt are local planner states, not stack routes.
  const editorOpen = draft !== null || deleteTarget !== null;
  const closeEditor = useCallback(() => {
    if (lock.current) return;
    Keyboard.dismiss();
    setDraft(null);
    setEditingId(undefined);
    setDeleteTarget(null);
    setFailure('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);

  function handleBack() {
    if (busy || lock.current) return;
    if (editorOpen) {
      closeEditor();
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace(ageBand === 'teen' ? '/teen' as Href : '/(tabs)');
  }

  // Android system back should cancel the local editor before popping its route.
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy || lock.current) return true;
      if (!editorOpen) return false;
      closeEditor();
      return true;
    });
    return () => subscription.remove();
  }, [busy, editorOpen, closeEditor]));

  function patchDraft(change: Partial<PlanDraft>) {
    setDraft(previous => previous ? { ...previous, ...change } : null);
    setFailure('');
  }
  async function submit() {
    if (!draft || lock.current) return;
    if (!adult && draft.mealItems?.length) { setFailure('Food nutrition planning is not available for this account.'); return; }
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
  async function openActivity(plan: ScheduledPlan) {
    if (busy || lock.current) return;
    const kind = plan.kind;
    if (mealKind(kind)) {
      router.push({ pathname: ageBand === 'teen' ? '/meal-journal' : '/food/add', params: { meal: kind } } as Href);
      return;
    }
    if (kind !== 'strength') {
      router.push((kind === 'run' ? '/workout/run' : '/workout/cycling') as Href);
      return;
    }
    if (workoutLoading) return;
    if (ongoingWorkout) {
      router.push('/workout/strength');
      return;
    }
    if (!plan.workoutTemplateId) {
      if (activeWorkout?.completedAt) clearActiveWorkout();
      router.push('/workout/start');
      return;
    }
    lock.current = true; setBusy(true); setFailure(''); setMessage('');
    try {
      const started = await startWorkoutFromTemplate(plan.workoutTemplateId);
      if (started) router.push('/workout/strength');
      else {
        setFailure('Could not start the scheduled template. If another workout is active, resume it; otherwise check your connection or edit the plan.');
        await refresh();
      }
    } catch {
      setFailure('Could not start the scheduled template. Please try again.');
    } finally {
      lock.current = false; setBusy(false);
    }
  }
  const fieldStyle = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceSecondary }];
  const buttonStyle = [styles.button, { borderColor: colors.border }];
  const muted = { color: colors.textSecondary };
  const text = { color: colors.text };
  // Reading existing plans is independent of creating a new plan.
  const canAdd = !editorOpen && !busy;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ gestureEnabled: !editorOpen && !busy }} />
      <SecondaryPageHeader
        title={draft ? editingId ? 'Edit plan' : 'New plan' : deleteTarget ? 'Delete plan' : formatPlanDate(selectedDate, { month: 'long', year: 'numeric' })}
        backLabel={editorOpen ? 'Back to planner' : 'Back'}
        onBack={handleBack}
        backDisabled={busy}
        rightAction={editorOpen ? undefined : {
          icon: 'today-outline', label: 'Today', accessibilityLabel: 'Jump to today',
          disabled: busy, onPress: () => selectDate(today),
        }}
      />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 30 }}>
        {message ? <Text accessibilityLiveRegion="polite" style={{ color: colors.primary, fontWeight: '700' }}>{message}</Text> : null}
        {failure ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{failure}</Text> : null}
        {draft ? (
          <AppCard>
            {editingId && plans.some(plan => plan.id === editingId && plan.repeatRule !== 'none') && <Text style={muted}>Changes apply to the entire repeating series.</Text>}
            <Text style={[styles.label, text]}>Activity</Text>
            <View style={styles.chips}>
              {PLAN_KINDS.map(kind => (
                <Pressable key={kind} accessibilityRole="button" accessibilityState={{ selected: draft.kind === kind }} disabled={busy} onPress={() => patchDraft({ kind, ...(!mealKind(kind) ? { mealItems: [] } : {}), ...(kind !== 'strength' ? { workoutTemplateId: null } : {}) })}
                  style={[styles.chip, { borderColor: draft.kind === kind ? colors.primary : colors.border, backgroundColor: draft.kind === kind ? colors.surfaceSecondary : colors.surface }]}>
                  <Text style={{ color: draft.kind === kind ? colors.primary : colors.text, fontWeight: '600' }}>{planKindLabel(kind)}</Text>
                </Pressable>
              ))}
            </View>
            {draft.kind === 'strength' && (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, text]}>Workout template (optional)</Text>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: !draft.workoutTemplateId }} disabled={busy}
                  onPress={() => patchDraft({ workoutTemplateId: null })}
                  style={[buttonStyle, { borderColor: !draft.workoutTemplateId ? colors.primary : colors.border }]}>
                  <Text style={{ color: !draft.workoutTemplateId ? colors.primary : colors.text, fontWeight: '700' }}>No template</Text>
                </Pressable>
                {templatesLoading ? <ActivityIndicator color={colors.primary} /> : workoutTemplates.length === 0 ? (
                  <Text style={muted}>No saved workout templates. You can still schedule a strength workout.</Text>
                ) : workoutTemplates.map(template => (
                  <Pressable key={template.id} accessibilityRole="button" accessibilityState={{ selected: draft.workoutTemplateId === template.id }}
                    disabled={busy} onPress={() => {
                      const previous = workoutTemplates.find(item => item.id === draft.workoutTemplateId);
                      const autoTitle = !draft.title.trim() || draft.title === previous?.name.slice(0, 100);
                      patchDraft({ workoutTemplateId: template.id, ...(autoTitle ? { title: template.name.slice(0, 100) } : {}) });
                    }}
                    style={[styles.templateChoice, { borderColor: draft.workoutTemplateId === template.id ? colors.primary : colors.border, backgroundColor: colors.surfaceSecondary }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.title, text]}>{template.name}</Text>
                      <Text style={muted}>{template.exercises.length} exercises · {template.exercises.reduce((sum, exercise) => sum + exercise.setCount, 0)} sets</Text>
                    </View>
                    <Ionicons name={draft.workoutTemplateId === template.id ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={draft.workoutTemplateId === template.id ? colors.primary : colors.textSecondary} />
                  </Pressable>
                ))}
                {!templatesLoading && draft.workoutTemplateId && !workoutTemplates.some(template => template.id === draft.workoutTemplateId) && (
                  <Text style={muted}>Linked template not shown. Refresh templates, choose another, or clear the selection.</Text>
                )}
                <Pressable accessibilityRole="button" disabled={busy || templatesLoading} onPress={() => void loadWorkoutTemplates()} style={styles.addAction}>
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Refresh templates</Text>
                </Pressable>
              </View>
            )}
            <Text style={[styles.label, text]}>Title</Text>
            <TextInput accessibilityLabel="Plan title" placeholder={mealKind(draft.kind) ? 'e.g. Chicken and rice' : 'e.g. Upper body'} placeholderTextColor={colors.textSecondary} style={fieldStyle} value={draft.title} onChangeText={title => patchDraft({ title })} maxLength={100} editable={!busy} />
            {adult && mealKind(draft.kind) && (
              <PlannedMealItems items={draft.mealItems ?? []} disabled={busy}
                onChange={items => patchDraft({ mealItems: items, ...(!draft.title.trim() && items.length ? { title: items[0].name.slice(0, 100) } : {}) })} />
            )}
            <Text style={[styles.label, text]}>Start date</Text>
            <DateTimeField mode="date" label="Start date" value={draft.startDate} onChange={startDate => patchDraft({ startDate })} minimumDate={editingId ? "1900-01-01" : today} maximumDate="9999-12-31" disabled={busy} height={44} />
            <Text style={[styles.label, text]}>Time</Text>
            <DateTimeField mode="time" label="Local time" value={draft.localTime} onChange={localTime => patchDraft({ localTime })} disabled={busy} height={44} />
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
              <DateTimeField mode="date" label="End date" value={draft.endDate ?? ''} onChange={endDate => patchDraft({ endDate: endDate || null })} minimumDate={draft.startDate || "1900-01-01"} maximumDate="9999-12-31" clearable placeholder="No end date" disabled={busy} height={44} />
              <Text style={muted}>{draft.repeatRule === 'weekly' ? 'Repeats on the start date’s weekday.' : 'Repeats every day.'} Leave the end date blank to keep repeating.</Text>
            </>}
            {adult && draftNutrition && mealKind(draft.kind) && (
              <NutritionSummary label="Projected plan on start date"
                calories={draftNutrition.calories + mealItemCalories(draft.mealItems ?? [])}
                unestimated={draftNutrition.unestimated + (draft.mealItems?.length ? 0 : 1)} target={calorieTarget} />
            )}
            <Text style={[styles.label, text]}>Notes (optional)</Text>
            <TextInput accessibilityLabel="Notes" placeholder="Details or preparation" placeholderTextColor={colors.textSecondary} multiline style={[fieldStyle, { minHeight: 85, textAlignVertical: 'top' }]} value={draft.notes} maxLength={500} onChangeText={notes => patchDraft({ notes })} editable={!busy} />
            <View style={styles.row}>
              <Pressable accessibilityRole="button" disabled={busy} onPress={closeEditor} style={[buttonStyle, { flex: 1 }]}>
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
              <Pressable accessibilityRole="button" disabled={busy} onPress={closeEditor} style={[buttonStyle, { flex: 1 }]}><Text style={[styles.label, text]}>Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void confirmDelete()} style={[buttonStyle, { flex: 1, borderColor: colors.danger }]}>{busy ? <ActivityIndicator color={colors.danger} /> : <Text style={[styles.label, { color: colors.danger }]}>Delete</Text>}</Pressable>
            </View>
          </AppCard>
        ) : (
          <>
            <View style={styles.calendar}>
              <View style={styles.weekHeader}>
                <Pressable accessibilityRole="button" accessibilityLabel="Previous week" disabled={busy}
                  onPress={() => selectDate(addPlanDays(selectedDate, -7))} style={styles.weekAction}>
                  <Ionicons name="chevron-back" size={20} color={colors.primary} />
                </Pressable>
                <Text style={[styles.weekLabel, muted]}>{formatPlanDate(weekStart, { month: 'short', day: 'numeric' })} – {formatPlanDate(weekDays[6], { month: 'short', day: 'numeric', ...(weekStart.slice(0, 4) !== weekDays[6].slice(0, 4) ? { year: 'numeric' } : {}) })}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Next week" disabled={busy}
                  onPress={() => selectDate(addPlanDays(selectedDate, 7))} style={styles.weekAction}>
                  <Ionicons name="chevron-forward" size={20} color={colors.primary} />
                </Pressable>
              </View>
              <View style={[styles.row, { gap: 5 }]}>
                {weekDays.map(date => {
                  const isSelected = selectedDate === date;
                  const count = occurrences.filter(item => item.date === date).length;
                  return (
                    <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: isSelected, disabled: busy }}
                      accessibilityLabel={formatPlanDate(date, { weekday: 'long', month: 'long', day: 'numeric' }) + (loading || error ? ', plan count unavailable' : ', ' + count + ' plans')}
                      disabled={busy} onPress={() => selectDate(date)}
                      style={[styles.day, { backgroundColor: isSelected ? colors.accentSurface : colors.surface, borderColor: date === today ? colors.primary : 'transparent' }]}>
                      <Text style={{ color: isSelected ? colors.primary : colors.textSecondary, fontSize: 11 }}>{formatPlanDate(date, { weekday: 'short' }).slice(0, 3)}</Text>
                      <Text style={[styles.dayNumber, { color: isSelected ? colors.primary : colors.text }]}>{Number(date.slice(-2))}</Text>
                      <Text style={{ fontSize: 11, color: count && !loading && !error ? colors.primary : colors.textSecondary }}>{loading || error || !count ? '–' : count}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.chips}>
              {(['all', 'workout', 'meal'] as const).map(value => (
                <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === filter }} onPress={() => setFilter(value)} style={[styles.chip, { borderColor: value === filter ? colors.primary : colors.border, backgroundColor: colors.surface }]}>
                  <Text style={{ color: value === filter ? colors.primary : colors.text, fontWeight: '700' }}>{value === 'all' ? 'All' : value === 'workout' ? 'Workouts' : 'Meals'}</Text>
                </Pressable>
              ))}
            </View>
            <Text accessibilityRole="header" style={[styles.dateHeading, text]}>{formatPlanDate(selectedDate, { weekday: 'long', month: 'short', day: 'numeric' })}</Text>
            {dailyNutrition && filter !== 'workout' && (
              <AppCard>
                <NutritionSummary label="Daily planned nutrition" calories={dailyNutrition.calories}
                  unestimated={dailyNutrition.unestimated} target={calorieTarget} />
              </AppCard>
            )}
            {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
              <AppCard><Text style={muted}>Could not load your schedule. You can still start a new plan, or check your connection and retry.</Text><Pressable onPress={() => void refresh()} accessibilityRole="button"><Text style={{ color: colors.primary, fontWeight: '700' }}>Retry</Text></Pressable></AppCard>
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
                {plan.kind === 'strength' && plan.workoutTemplateId && (
                  <Text style={muted}>Template: {workoutTemplates.find(template => template.id === plan.workoutTemplateId)?.name ?? 'Linked workout template'}</Text>
                )}
                {adult && mealKind(plan.kind) && !!plan.mealItems?.length && (
                  <View style={{ gap: 5 }}>
                    {plan.mealItems.map((item, index) => (
                      <View key={index} style={styles.row}>
                        <Text style={[muted, { flex: 1 }]}>{item.name} · {item.quantity} × {item.serving || 'logged portion'}</Text>
                        <Text style={muted}>{Math.round(item.calories * item.quantity)} cal</Text>
                      </View>
                    ))}
                    <Text style={[styles.label, text]}>Meal estimate: {Math.round(mealItemCalories(plan.mealItems))} cal</Text>
                  </View>
                )}
                {plan.notes ? <Text style={muted}>{plan.notes}</Text> : null}
                <View style={[styles.row, { flexWrap: 'wrap' }]}>
                  {date === today && <Pressable accessibilityRole="button" disabled={busy || (plan.kind === 'strength' && workoutLoading)} onPress={() => void openActivity(plan)} style={[buttonStyle, { borderColor: colors.primary, opacity: busy || (plan.kind === 'strength' && workoutLoading) ? 0.5 : 1 }]}><Text style={[styles.label, { color: colors.primary }]}>{mealKind(plan.kind) ? 'Log meal' : plan.kind === 'strength' && ongoingWorkout ? 'Resume workout' : plan.workoutTemplateId ? 'Start template' : 'Start activity'}</Text></Pressable>}
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => openEditor(plan)} style={buttonStyle}><Text style={[styles.label, text]}>Edit{plan.repeatRule !== 'none' ? ' series' : ''}</Text></Pressable>
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => { if (lock.current) return; setDeleteTarget(plan); setMessage(''); setFailure(''); scroll.current?.scrollTo({ y: 0, animated: false }); }} style={buttonStyle}><Text style={[styles.label, { color: colors.danger }]}>Delete</Text></Pressable>
                </View>
              </AppCard>
            ))}
            <Pressable accessibilityRole="button" accessibilityLabel="Add plan" accessibilityState={{ disabled: !canAdd }}
              disabled={!canAdd} onPress={() => openEditor()}
              style={({ pressed }) => [styles.primaryAddAction, { backgroundColor: colors.primary, opacity: !canAdd ? 0.4 : pressed ? 0.8 : 1 }]}>
              <Ionicons name="add" size={22} color={colors.onPrimary} />
              <Text style={[styles.primaryAddLabel, { color: colors.onPrimary }]}>Add plan</Text>
            </Pressable>
            <SectionNavigationCard label="Reminder settings" icon="notifications-outline"
              onPress={() => { if (!busy && !lock.current) router.push('/profile/notifications' as Href); }} />
            <Text style={muted}>Plans are separate from your completed workout and food history. Log the actual activity when you're ready.</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NutritionSummary({ label, calories, unestimated, target }: { label: string; calories: number; unestimated: number; target: number | null }) {
  const { colors } = useAppearance();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.title, { color: colors.text }]}>{label}</Text>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Text style={{ color: colors.textSecondary }}>Planned estimate</Text>
        <Text style={[styles.title, { color: colors.text }]}>{Math.round(calories)} cal</Text>
      </View>
      {target !== null && (
        <>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: colors.textSecondary }}>Daily target</Text>
            <Text style={{ color: colors.text }}>{Math.round(target)} cal</Text>
          </View>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: colors.textSecondary }}>{calories > target ? 'Planned above target' : 'Not yet allocated'}</Text>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{Math.round(Math.abs(target - calories))} cal</Text>
          </View>
        </>
      )}
      {unestimated > 0 && <Text style={{ color: colors.textSecondary }}>{unestimated} meal{unestimated === 1 ? '' : 's'} without a nutrition estimate; excluded from total.</Text>}
      <Text style={{ color: colors.textSecondary }}>Planning estimates only. Food logged as eaten is tracked separately.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 6 },
  weekHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  weekLabel: { flex: 1, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  dayNumber: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  dateHeading: { fontSize: 20, fontWeight: '600' },
  primaryAddAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  primaryAddLabel: { fontSize: 16, fontWeight: '700' },
  addAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  templateChoice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 56 },
  title: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', paddingVertical: 9 },
  input: { borderWidth: 1, borderRadius: 10, minHeight: 44, padding: 12, fontSize: 15 },
  day: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, gap: 4, paddingVertical: 12 },
  button: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
