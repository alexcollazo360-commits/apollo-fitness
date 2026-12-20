import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { setReminderAccount, subscribeReminderTaps, syncPlanReminders } from '../lib/reminders';
import type { ReminderTap } from '../lib/reminderRules';

// Remain mounted across account changes. Do not clear the previous queue just
// because initial authentication is still restoring its session.
export default function ReminderLifecycle({ userId, authLoading, routeReady }: {
  userId: string | null; authLoading: boolean; routeReady: boolean;
}) {
  const router = useRouter();
  const [tap, setTap] = useState<ReminderTap | null>(null);

  useEffect(() => {
    if (authLoading && !userId) return;
    void setReminderAccount(userId);
    if (!userId) return;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void syncPlanReminders(userId);
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void syncPlanReminders(userId);
    }, 10 * 60000);
    return () => { listener.remove(); clearInterval(timer); };
  }, [userId, authLoading]);

  useEffect(() => subscribeReminderTaps(setTap), []);
  useEffect(() => {
    if (!tap || authLoading) return;
    if (tap.userId !== userId) { setTap(null); return; }
    if (!routeReady) return;
    setTap(null);
    router.navigate({ pathname: '/planner', params: { date: tap.date } } as Href);
  }, [tap, userId, authLoading, routeReady, router]);

  return null;
}
