import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppCard from '../../components/AppCard';
import { exerciseLibrary } from '../../constants/exercises';
import { type ThemeColors, spacing } from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useWorkout, type WorkoutTemplate } from '../../context/WorkoutContext';
import { validateTemplateDraft, type TemplateDraftExercise } from '../../lib/workoutTemplateDraft';

type Draft = { id?: string; name: string; exercises: TemplateDraftExercise[] };
type Field = 'sets' | 'reps' | 'weight' | 'rest';

const fields: { key: Field; label: string; placeholder: string }[] = [
  { key: 'sets', label: 'Sets', placeholder: '1' },
  { key: 'reps', label: 'Target reps', placeholder: 'Optional' },
  { key: 'weight', label: 'Target weight', placeholder: 'Optional' },
  { key: 'rest', label: 'Rest (sec)', placeholder: 'Optional' },
];

export default function WorkoutTemplatesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedAppearance } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { workoutTemplates, templatesLoading, activeWorkout, loading, loadWorkoutTemplates,
    saveTemplateDraft, startWorkoutFromTemplate, deleteWorkoutTemplate } = useWorkout();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const locked = useRef(false);
  const nextKey = useRef(1);
  const scroll = useRef<import('react-native').ScrollViewInstance>(null);
  const ongoing = !!activeWorkout && !activeWorkout.completedAt;
  const onPrimary = resolvedAppearance === 'dark' ? '#08110B' : '#FFFFFF';

  async function refresh() {
    try { setRefreshFailed(!(await loadWorkoutTemplates())); }
    catch { setRefreshFailed(true); }
  }
  useEffect(() => { void refresh(); }, []);

  function openEditor(template?: WorkoutTemplate) {
    if (locked.current) return;
    setError(''); setNotice(''); setSearch('');
    setDraft({
      id: template?.id,
      name: template?.name ?? '',
      exercises: (template?.exercises ?? []).map(exercise => ({
        key: nextKey.current++, name: exercise.exerciseName,
        sets: String(Math.max(1, exercise.setCount)),
        reps: exercise.targetReps == null ? '' : String(exercise.targetReps),
        weight: exercise.targetWeight == null ? '' : String(exercise.targetWeight),
        rest: exercise.restSeconds == null ? '' : String(exercise.restSeconds),
      })),
    });
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  const closeEditor = useCallback(() => {
    if (locked.current) return;
    Keyboard.dismiss();
    setDraft(null); setSearch(''); setError('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const requestCloseEditor = useCallback(() => {
    if (locked.current) return;
    if (Platform.OS === 'web') {
      if (window.confirm('Discard unsaved template changes?')) closeEditor();
    } else {
      Alert.alert('Discard changes?', 'Your unsaved template changes will be lost.',
        [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: closeEditor }]);
    }
  }, [closeEditor]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked.current) return true;
      if (draft) { requestCloseEditor(); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [draft, requestCloseEditor]));

  function back() {
    if (locked.current) return;
    if (draft) { requestCloseEditor(); return; }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/workout' as Href);
  }

  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    return exerciseLibrary.filter(item => !query || `${item.name} ${item.category}`.toLowerCase().includes(query)).slice(0, 15);
  }, [search]);

  function addExercise(raw: string) {
    const name = raw.trim();
    if (locked.current || !name || !draft) return;
    if (name.length > 120) { setError('Exercise name is too long.'); return; }
    if (draft.exercises.length >= 40) { setError('A template can contain up to 40 exercises.'); return; }
    const exercise: TemplateDraftExercise = { key: nextKey.current++, name, sets: '1', reps: '', weight: '', rest: '' };
    setDraft(current => current ? { ...current, exercises: [...current.exercises, exercise] } : null);
    setSearch(''); setError(''); Keyboard.dismiss();
  }

  function patchExercise(key: number, field: Field, value: string) {
    setDraft(current => current ? { ...current, exercises: current.exercises.map(item => item.key === key ? { ...item, [field]: value } : item) } : null);
    setError('');
  }

  function moveExercise(index: number, delta: number) {
    setDraft(current => {
      if (!current || index + delta < 0 || index + delta >= current.exercises.length) return current;
      const exercises = [...current.exercises];
      const [item] = exercises.splice(index, 1);
      exercises.splice(index + delta, 0, item);
      return { ...current, exercises };
    });
  }

  async function save() {
    if (locked.current || !draft) return;
    const valid = validateTemplateDraft(draft.name, draft.exercises);
    if (!valid.ok) { setError(valid.message); return; }
    locked.current = true; setBusy(true); setError(''); Keyboard.dismiss();
    try {
      if (!(await saveTemplateDraft(valid.name, valid.exercises, draft.id))) {
        setError('Could not save this template. Check your connection and try again.');
        return;
      }
      setDraft(null); setSearch(''); setNotice('Template saved.');
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch { setError('Could not save this template. Please try again.'); }
    finally { locked.current = false; setBusy(false); }
  }

  async function start(template: WorkoutTemplate) {
    if (locked.current || ongoing || loading) return;
    locked.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (!(await startWorkoutFromTemplate(template.id))) { setError('Could not start the template. Resume any active workout or try again.'); return; }
      router.push('/workout/strength');
    } catch { setError('Could not start this template. Please try again.'); }
    finally { locked.current = false; setBusy(false); }
  }

  async function remove(template: WorkoutTemplate) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (!(await deleteWorkoutTemplate(template.id))) { setError('Could not delete this template.'); return; }
      setNotice('Template deleted.');
    } catch { setError('Could not delete this template.'); }
    finally { locked.current = false; setBusy(false); }
  }

  function confirmDelete(template: WorkoutTemplate) {
    const message = `Delete "${template.name}"? Existing workout history will not be deleted. Linked plans may need a new template.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void remove(template);
    } else {
      Alert.alert('Delete template', message, [
        { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void remove(template) },
      ]);
    }
  }

  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ gestureEnabled: !draft && !busy, headerShown: false }} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={busy} style={styles.headerButton} onPress={back}>
          <Ionicons name="chevron-back" size={25} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>{draft ? (draft.id ? 'Edit template' : 'New template') : 'Workout templates'}</Text>
        <View style={styles.headerButton} />
      </View>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
        {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
        {notice && !draft ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
        {draft ? (
          <>
            <AppCard>
              <Text style={styles.label}>Template name</Text>
              <TextInput style={styles.input} accessibilityLabel="Template name" placeholder="e.g. Push day" placeholderTextColor={colors.textSecondary}
                keyboardAppearance={resolvedAppearance} value={draft.name} maxLength={100} editable={!busy}
                onChangeText={name => { setDraft(current => current ? { ...current, name } : null); setError(''); }} />
              <Text style={styles.muted}>Plan your exercises and optional targets. Your actual workout will still be logged separately.</Text>
            </AppCard>
            {draft.exercises.map((item, index) => (
              <AppCard key={item.key}>
                <View style={styles.row}>
                  <Text style={[styles.title, { flex: 1 }]}>{index + 1}. {item.name}</Text>
                  {([{ delta: -1, icon: 'arrow-up' }, { delta: 1, icon: 'arrow-down' }] as const).map(action => {
                    const disabled = busy || index + action.delta < 0 || index + action.delta >= draft.exercises.length;
                    return <Pressable key={action.delta} style={[styles.smallButton, disabled && styles.disabled]} accessibilityRole="button"
                      accessibilityLabel={`Move ${item.name} ${action.delta < 0 ? 'up' : 'down'}`} disabled={disabled}
                      onPress={() => moveExercise(index, action.delta)}><Ionicons name={action.icon} size={19} color={colors.text} /></Pressable>;
                  })}
                  <Pressable style={styles.smallButton} accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`} disabled={busy}
                    onPress={() => setDraft(current => current ? { ...current, exercises: current.exercises.filter(exercise => exercise.key !== item.key) } : null)}>
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </View>
                <View style={styles.fields}>
                  {fields.map(field => (
                    <View key={field.key} style={styles.field}>
                      <Text style={styles.label}>{field.label}</Text>
                      <TextInput style={styles.input} value={item[field.key]} placeholder={field.placeholder} placeholderTextColor={colors.textSecondary}
                        keyboardType={field.key === 'weight' ? 'decimal-pad' : 'number-pad'} keyboardAppearance={resolvedAppearance}
                        accessibilityLabel={`${item.name} ${field.label}`} editable={!busy} maxLength={10}
                        onChangeText={value => patchExercise(item.key, field.key, value)} />
                    </View>
                  ))}
                </View>
              </AppCard>
            ))}
            <AppCard>
              <Text style={styles.title}>Add exercise</Text>
              <TextInput style={styles.input} value={search} onChangeText={setSearch} editable={!busy}
                keyboardAppearance={resolvedAppearance} accessibilityLabel="Search exercises" placeholder="Search exercises" placeholderTextColor={colors.textSecondary} maxLength={120} />
              {matches.map((item, index) => (
                <Pressable key={`${item.name}-${index}`} accessibilityRole="button" style={styles.result} disabled={busy}
                  onPress={() => addExercise(item.name)}>
                  <View style={{ flex: 1 }}><Text style={styles.title}>{item.name}</Text><Text style={styles.muted}>{item.category}</Text></View>
                  <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                </Pressable>
              ))}
              {search.trim() && !exerciseLibrary.some(item => item.name.toLowerCase() === search.trim().toLowerCase()) ? (
                <Pressable accessibilityRole="button" style={styles.outline} disabled={busy} onPress={() => addExercise(search)}>
                  <Text style={styles.actionText}>Add custom exercise: {search.trim()}</Text>
                </Pressable>
              ) : null}
            </AppCard>
            {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" style={[styles.primary, busy && styles.disabled]} disabled={busy} onPress={() => void save()}>
              {busy ? <ActivityIndicator color={onPrimary} /> : <Text style={[styles.primaryText, { color: onPrimary }]}>Save template</Text>}
            </Pressable>
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" style={[styles.primary, busy && styles.disabled]} disabled={busy} onPress={() => openEditor()}>
              <Ionicons name="add" size={23} color={onPrimary} /><Text style={[styles.primaryText, { color: onPrimary }]}>Create workout template</Text>
            </Pressable>
            {templatesLoading ? <ActivityIndicator color={colors.primary} /> : refreshFailed ? (
              <AppCard><Text style={styles.muted}>Unable to refresh templates.</Text><Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.outline}><Text style={styles.actionText}>Retry</Text></Pressable></AppCard>
            ) : workoutTemplates.length === 0 ? (
              <AppCard><Text style={styles.title}>No saved templates</Text><Text style={styles.muted}>Create a reusable routine without starting a workout.</Text></AppCard>
            ) : null}
            {!templatesLoading && workoutTemplates.map(template => (
              <AppCard key={template.id}>
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.title}>{template.name}</Text>
                    <Text style={styles.muted}>{template.exercises.length} exercises · {template.exercises.reduce((n, item) => n + item.setCount, 0)} sets</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${template.name}`} disabled={busy} style={styles.smallButton} onPress={() => openEditor(template)}>
                    <Ionicons name="pencil-outline" size={21} color={colors.primary} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${template.name}`} disabled={busy} style={styles.smallButton} onPress={() => confirmDelete(template)}>
                    <Ionicons name="trash-outline" size={21} color={colors.danger} />
                  </Pressable>
                </View>
                {template.exercises.map(exercise => (
                  <View key={exercise.id} style={styles.summary}>
                    <Text style={styles.summaryName}>{exercise.exerciseName}</Text>
                    <Text style={styles.muted}>{exercise.setCount} sets{exercise.targetReps != null ? ` · ${exercise.targetReps} reps` : ''}{exercise.targetWeight != null ? ` · Weight ${exercise.targetWeight}` : ''}{exercise.restSeconds != null ? ` · Rest ${exercise.restSeconds}s` : ''}</Text>
                  </View>
                ))}
                <View style={styles.row}>
                  <Pressable accessibilityRole="button" style={[styles.primary, styles.flex, (busy || ongoing || loading) && styles.disabled]}
                    disabled={busy || ongoing || loading} onPress={() => void start(template)}>
                    <Text style={[styles.primaryText, { color: onPrimary }]}>{ongoing ? 'Workout active' : 'Start'}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" style={[styles.outline, styles.flex]} disabled={busy}
                    onPress={() => router.push({ pathname: '/planner', params: { filter: 'workout', templateId: template.id } } as Href)}>
                    <Text style={styles.actionText}>Schedule</Text>
                  </Pressable>
                </View>
              </AppCard>
            ))}
            {busy ? <ActivityIndicator color={colors.primary} /> : null}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    heading: { flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '800', color: colors.text },
    content: { padding: spacing.md, gap: spacing.md },
    title: { fontSize: 16, fontWeight: '700', color: colors.text },
    label: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 5 },
    muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
    input: { backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, borderRadius: 10, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, color: colors.text },
    primary: { minHeight: 48, backgroundColor: colors.primary, borderRadius: 12, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 6, padding: 12 },
    outline: { minHeight: 48, borderWidth: 1, borderColor: colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 10 },
    primaryText: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
    actionText: { color: colors.primary, fontSize: 14, fontWeight: '800', textAlign: 'center' },
    disabled: { opacity: 0.45 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    flex: { flex: 1 },
    smallButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
    fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    field: { width: '47%', flexGrow: 1 },
    result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
    summary: { paddingTop: 8, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth, gap: 4 },
    summaryName: { color: colors.text, fontWeight: '600', fontSize: 14 },
    error: { color: colors.danger, fontWeight: '600' },
    notice: { color: colors.primary, fontWeight: '600' },
  });
}
