// Web/other platforms: the native module is resolved on iOS and Android.
import { DEFAULT_REMINDERS, type ReminderPreferences, type ReminderStatus, type ReminderSyncResult, type ReminderTap } from './reminderRules';
export async function setReminderAccount(_userId: string | null): Promise<ReminderSyncResult> { return 'unsupported'; }
export async function syncPlanReminders(_userId: string, _changedPlanId?: string): Promise<ReminderSyncResult> { return 'unsupported'; }
export async function getReminderStatus(_userId: string): Promise<ReminderStatus> { return { supported: false, allowed: false, canAskAgain: false, pending: 0, preferences: { ...DEFAULT_REMINDERS } }; }
export async function requestReminderPermission(_userId: string): Promise<boolean> { return false; }
export async function saveReminderPreferences(_userId: string, _prefs: ReminderPreferences): Promise<ReminderSyncResult> { return 'unsupported'; }
export async function sendTestReminder(_userId: string): Promise<boolean> { return false; }
export function subscribeReminderTaps(_callback: (tap: ReminderTap) => void): () => void { return () => {}; }
