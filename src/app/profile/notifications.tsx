import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppCard from '../../components/AppCard';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import { DEFAULT_REMINDERS, MAX_PENDING_REMINDERS, REMINDER_HORIZON_DAYS, REMINDER_LEADS, type ReminderPreferences, type ReminderStatus } from '../../lib/reminderRules';
import { getReminderStatus, requestReminderPermission, saveReminderPreferences, sendTestReminder, syncPlanReminders } from '../../lib/reminders';

export default function NotificationsScreen() {
  const { session } = useProfile();
  const userId = session?.user.id;
  if (!userId) return null;
  return <ReminderSettings key={userId} userId={userId} />;
}

function ReminderSettings({ userId }: { userId: string }) {
  const router = useRouter();
  const { ageBand } = useProfile();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const [status, setStatus] = useState<ReminderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const prefs = status?.preferences ?? DEFAULT_REMINDERS;
  const refresh = useCallback(async () => {
    try { setStatus(await getReminderStatus(userId)); }
    catch { setError('Unable to read notification settings. Please try again.'); }
  }, [userId]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => listener.remove();
  }, [refresh]));

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setNotice(''); setError('');
    try { await action(); }
    catch { setError('Unable to update reminders. Please try again.'); }
    finally { await refresh(); setBusy(false); lock.current = false; }
  }
  function update(patch: Partial<ReminderPreferences>) {
    void run(async () => {
      const next = { ...prefs, ...patch };
      const result = await saveReminderPreferences(userId, next);
      if (result !== 'ok') setError('Reminder settings may have been saved, but syncing failed. Try refreshing reminders.');
      else setNotice('Reminder preferences saved.');
    });
  }
  const labelColor = { color: colors.text };
  const secondary = { color: colors.textSecondary };
  const button = [styles.button, { borderColor: colors.primary }];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={() => { if (router.canGoBack()) router.back(); else router.replace(ageBand === 'teen' ? '/teen' as import('expo-router').Href : '/(tabs)'); }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, labelColor]}>Notifications</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
        {error ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{error}</Text> : null}
        {notice ? <Text accessibilityLiveRegion="polite" style={{ color: colors.primary, fontWeight: '700' }}>{notice}</Text> : null}
        {busy && <ActivityIndicator color={colors.primary} />}
        {!status ? (
          <AppCard>
            <Text style={secondary}>Reading notification settings…</Text>
            <Pressable accessibilityRole="button" onPress={() => void refresh()}><Text style={{ color: colors.primary, fontWeight: '700' }}>Retry</Text></Pressable>
          </AppCard>
        ) : !status.supported ? (
          <AppCard><Text style={[styles.title, labelColor]}>Mobile reminders</Text><Text style={secondary}>Use the iOS or Android app to receive scheduled reminders. Browser notifications are not supported.</Text></AppCard>
        ) : (
          <>
            <AppCard>
              <View style={styles.row}>
                <Ionicons name="notifications-outline" size={24} color={colors.primary} />
                <Text style={[styles.title, labelColor, { flex: 1 }]}>Device permission</Text>
                <Text style={{ color: status.allowed ? colors.primary : colors.textSecondary }}>{status.allowed ? 'Allowed' : 'Not allowed'}</Text>
              </View>
              <Text style={secondary}>Allow reminders from your meal and workout planner. Notification text is generic to protect your privacy.</Text>
              {!status.allowed && (
                <Pressable accessibilityRole="button" disabled={busy} style={button} onPress={() => void run(async () => {
                  if (!status.canAskAgain) { await Linking.openSettings(); return; }
                  const granted = await requestReminderPermission(userId);
                  if (granted) {
                    const result = await syncPlanReminders(userId);
                    if (result === 'ok') setNotice('Notifications allowed. Choose your reminder preferences below.');
                    else setError('Notifications allowed, but syncing failed. Try refreshing reminders.');
                  } else setNotice('Notifications were not enabled. You can change permissions in device settings.');
                })}>
                  <Text style={[styles.title, { color: colors.primary }]}>{status.canAskAgain ? 'Allow notifications' : 'Open device settings'}</Text>
                </Pressable>
              )}
            </AppCard>
            <AppCard>
              <Text style={[styles.title, labelColor]}>Planner reminders</Text>
              <View style={styles.row}>
                <View style={{ flex: 1 }}><Text style={[styles.title, labelColor]}>Workout reminders</Text><Text style={secondary}>Strength, running and cycling plans</Text></View>
                <Switch accessibilityLabel="Workout reminders" value={prefs.workouts} disabled={busy || (!status.allowed && !prefs.workouts)} onValueChange={workouts => update({ workouts })} />
              </View>
              <View style={styles.row}>
                <View style={{ flex: 1 }}><Text style={[styles.title, labelColor]}>Meal reminders</Text><Text style={secondary}>Scheduled meals and snacks</Text></View>
                <Switch accessibilityLabel="Meal reminders" value={prefs.meals} disabled={busy || (!status.allowed && !prefs.meals)} onValueChange={meals => update({ meals })} />
              </View>
              <Text style={[styles.title, labelColor]}>Remind me</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {REMINDER_LEADS.map(leadMinutes => (
                  <Pressable key={leadMinutes} accessibilityRole="button" accessibilityState={{ selected: leadMinutes === prefs.leadMinutes }} disabled={busy || !status.allowed} onPress={() => update({ leadMinutes })}
                    style={[styles.chip, { borderColor: leadMinutes === prefs.leadMinutes ? colors.primary : colors.border, backgroundColor: colors.surfaceSecondary }]}>
                    <Text style={{ color: leadMinutes === prefs.leadMinutes ? colors.primary : colors.text, fontWeight: '700' }}>{leadMinutes === 0 ? 'On time' : leadMinutes + ' min before'}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={secondary}>These preferences apply only to this device and this account.</Text>
            </AppCard>
            <AppCard>
              <View style={styles.row}>
                <Text style={[styles.title, labelColor, { flex: 1 }]}>Scheduled reminders</Text>
                <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 20 }}>{status.pending}</Text>
              </View>
              <Text style={secondary}>Apollo queues up to {MAX_PENDING_REMINDERS} upcoming reminders over approximately {REMINDER_HORIZON_DAYS} days. Open the app regularly to refresh them; changes from other devices are picked up when this app syncs. Device settings may delay delivery.</Text>
              <Pressable accessibilityRole="button" disabled={busy} style={button} onPress={() => void run(async () => {
                const result = await syncPlanReminders(userId);
                if (result === 'ok') setNotice('Reminders refreshed.');
                else setError('Unable to refresh reminders. Check your connection.');
              })}><Text style={[styles.title, { color: colors.primary }]}>Refresh reminders</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={busy || !status.allowed} style={[button, { opacity: status.allowed ? 1 : 0.5 }]} onPress={() => void run(async () => {
                const sent = await sendTestReminder(userId);
                if (sent) setNotice('Test reminder scheduled for about 10 seconds from now.');
                else setError('Unable to schedule the test reminder.');
              })}><Text style={[styles.title, { color: colors.primary }]}>Send test reminder</Text></Pressable>
            </AppCard>
          </>
        )}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  heading: { fontSize: 22, fontWeight: '800' },
  title: { fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: { borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: 10 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
});
