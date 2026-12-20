import AsyncStorage from '@react-native-async-storage/async-storage';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { setReminderAccount } from './reminders';
import { clearDevicePhotoCaches } from './deleteDeviceData';
import { resetDailyStepPreferences } from '../hooks/useDailySteps';

export type DeletionResult = { ok: true; appleManualRequired: boolean } | { ok: false; code: string };
export async function deleteMyAccount(options: { appleCode?: string; appleManual?: boolean }): Promise<DeletionResult> {
  const { data, error } = await supabase.functions.invoke('delete-account', {
    body: { confirmation: 'DELETE', ...options },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const result = await error.context.json();
        if (typeof result?.code === 'string') return { ok: false, code: result.code };
      } catch {}
    }
    return { ok: false, code: 'DELETE_FAILED' };
  }
  if (data?.ok !== true) return { ok: false, code: 'DELETE_FAILED' };
  return { ok: true, appleManualRequired: data.appleManualRequired === true };
}

export async function clearDeletedAccountData(userId: string): Promise<boolean> {
  const results = await Promise.allSettled([
    AsyncStorage.multiRemove([
      'apollo-ultra:tour:v1:' + userId,
      'apollo:achievement-celebrations:v1:' + userId,
      'apollo:reminders:v1:' + userId,
    ]),
    resetDailyStepPreferences(),
    setReminderAccount(null),
    clearDevicePhotoCaches(),
  ]);
  return results.every(result => result.status === 'fulfilled' && result.value !== 'error');
}
