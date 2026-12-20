import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { listPlans } from './plannerStore';
import {
  buildReminderQueue, parseReminderPreferences,
  type ReminderPreferences, type ReminderStatus, type ReminderSyncResult, type ReminderTap,
} from './reminderRules';
import { localPlanDate } from './planner';

const CHANNEL = 'apollo-planner-reminders';
const MARKER = 'apollo-planner-v1';
const storageKey = (userId: string) => 'apollo:reminders:v1:' + userId;
let currentUser: string | null = null;
let accountGeneration = 0;
let tail: Promise<unknown> = Promise.resolve();

// Serialize all schedule operations (sign-out, edit, permission and refresh).
function serial<T>(work: () => Promise<T>): Promise<T> {
  const result = tail.then(work, work);
  tail = result.catch(() => undefined);
  return result;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

async function createChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Planner reminders', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}
function allowedPermission(settings: Notifications.NotificationPermissionsStatus) {
  if (Platform.OS === 'ios') return settings.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED
    || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    || settings.ios?.status === Notifications.IosAuthorizationStatus.EPHEMERAL;
  return settings.granted;
}
const active = (userId: string, generation: number) => currentUser === userId && accountGeneration === generation;
const preferences = async (userId: string) => parseReminderPreferences(await AsyncStorage.getItem(storageKey(userId)));
function isOurs(request: Notifications.NotificationRequest) { return request.content.data?.source === MARKER; }

async function cancelMatching(predicate: (request: Notifications.NotificationRequest) => boolean) {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    if (isOurs(request) && predicate(request)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
}
async function dismissForeign(userId: string | null) {
  const delivered = await Notifications.getPresentedNotificationsAsync();
  for (const item of delivered) {
    if (isOurs(item.request) && (!userId || item.request.content.data?.userId !== userId)) {
      await Notifications.dismissNotificationAsync(item.request.identifier);
    }
  }
}

async function reconcile(userId: string, generation: number, changedPlanId?: string): Promise<ReminderSyncResult> {
  if (!active(userId, generation)) return 'inactive';
  // Invalidate an edited or deleted plan even if the subsequent server read fails.
  if (changedPlanId) await cancelMatching(request => request.content.data?.userId === userId && request.content.data?.planId === changedPlanId);
  const prefs = await preferences(userId);
  const allowed = allowedPermission(await Notifications.getPermissionsAsync());
  if (!active(userId, generation)) return 'inactive';
  if (!allowed || (!prefs.meals && !prefs.workouts)) {
    await cancelMatching(request => request.content.data?.userId === userId);
    return 'ok';
  }
  // Keep generic pending notifications for this account if the network is down.
  const plans = await listPlans(userId);
  if (!active(userId, generation)) return 'inactive';
  await createChannel();
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const otherCount = all.filter(request => !isOurs(request) || request.content.data?.test === true).length;
  const desired = buildReminderQueue(plans, prefs).slice(0, Math.max(0, 48 - otherCount));
  const desiredById = new Map(desired.map(item => [`apollo:${userId}:${item.key}:${item.time}`, item]));
  const existing = new Set<string>();
  for (const request of all) {
    if (!isOurs(request) || request.content.data?.test === true) continue;
    if (desiredById.has(request.identifier) && request.content.data?.userId === userId) existing.add(request.identifier);
    else await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
  for (const [identifier, item] of desiredById) {
    if (!active(userId, generation)) return 'inactive';
    if (existing.has(identifier) || item.time <= Date.now() + 1000) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: 'Apollo Ultra reminder',
        body: 'You have a scheduled activity. Open the planner to view it.',
        sound: 'default',
        data: { source: MARKER, userId, date: item.date, planId: item.planId },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(item.time), channelId: CHANNEL },
    });
    if (!active(userId, generation)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
      return 'inactive';
    }
  }
  return 'ok';
}

export function setReminderAccount(userId: string | null): Promise<ReminderSyncResult> {
  currentUser = userId;
  const generation = ++accountGeneration;
  return serial(async () => {
    try {
      if (generation !== accountGeneration) return 'inactive';
      await cancelMatching(request => !userId || request.content.data?.userId !== userId);
      try { await dismissForeign(userId); } catch { /* Pending cancellation is the priority. */ }
      if (!userId) return 'ok';
      return await reconcile(userId, generation);
    } catch { return 'error'; }
  });
}
export function syncPlanReminders(userId: string, changedPlanId?: string): Promise<ReminderSyncResult> {
  const generation = accountGeneration;
  return serial(async () => {
    try { return await reconcile(userId, generation, changedPlanId); } catch { return 'error'; }
  });
}
export async function getReminderStatus(userId: string): Promise<ReminderStatus> {
  return serial(async () => {
    const [prefs, permissions, pending] = await Promise.all([
      preferences(userId), Notifications.getPermissionsAsync(), Notifications.getAllScheduledNotificationsAsync(),
    ]);
    return { supported: true, allowed: allowedPermission(permissions), canAskAgain: permissions.canAskAgain,
      pending: pending.filter(request => isOurs(request) && request.content.data?.userId === userId && request.content.data?.test !== true).length, preferences: prefs };
  });
}
export function requestReminderPermission(userId: string): Promise<boolean> {
  const generation = accountGeneration;
  return serial(async () => {
    if (!active(userId, generation)) return false;
    await createChannel();
    let permission = await Notifications.getPermissionsAsync();
    if (!allowedPermission(permission) && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    return active(userId, generation) && allowedPermission(permission);
  });
}
export function saveReminderPreferences(userId: string, prefs: ReminderPreferences): Promise<ReminderSyncResult> {
  const generation = accountGeneration;
  return serial(async () => {
    try {
      if (!active(userId, generation)) return 'inactive';
      await AsyncStorage.setItem(storageKey(userId), JSON.stringify(prefs));
      // Remove old pending requests first, including if the network is unavailable.
      await cancelMatching(request => request.content.data?.userId === userId);
      return await reconcile(userId, generation);
    } catch { return 'error'; }
  });
}
export function sendTestReminder(userId: string): Promise<boolean> {
  const generation = accountGeneration;
  return serial(async () => {
    if (!active(userId, generation) || !allowedPermission(await Notifications.getPermissionsAsync())) return false;
    await createChannel();
    await cancelMatching(request => request.content.data?.test === true && request.content.data?.userId === userId);
    if (!active(userId, generation)) return false;
    const identifier = await Notifications.scheduleNotificationAsync({
      content: { title: 'Apollo Ultra', body: 'Test reminder — notifications are working.', sound: 'default',
        data: { source: MARKER, userId, date: localPlanDate(), test: true } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + 10000), channelId: CHANNEL },
    });
    if (!active(userId, generation)) { await Notifications.cancelScheduledNotificationAsync(identifier); return false; }
    return true;
  });
}
export function subscribeReminderTaps(callback: (tap: ReminderTap) => void): () => void {
  let alive = true;
  let lastId: string | null = null;
  function handle(response: Notifications.NotificationResponse | null) {
    if (!alive || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { request } = response.notification;
    const data = request.content.data;
    if (!isOurs(request) || typeof data?.userId !== 'string' || typeof data?.date !== 'string' || lastId === request.identifier) return;
    lastId = request.identifier;
    callback({ userId: data.userId, date: data.date, identifier: request.identifier });
    void Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }
  const listener = Notifications.addNotificationResponseReceivedListener(handle);
  void Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
  return () => { alive = false; listener.remove(); };
}
