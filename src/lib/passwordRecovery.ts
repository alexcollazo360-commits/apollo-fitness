import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { ensurePkceCrypto } from './pkceCrypto';
import { supabase } from './supabase';

// Keep recovery credentials and PKCE verifier separate from the app's main
// authenticated session. A recovery link must never sign into the dashboard.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Missing Supabase configuration');

const storageKey = 'apollo-ultra-password-recovery-v1';
let recoverySession: string | null = null;

// Keep the recovery session in memory; other storage keys (including the
// PKCE verifier) survive an app restart while the user opens their email.
const persistentStorage = Platform.OS === 'web' ? {
  getItem: async (k: string) => window.localStorage.getItem(k),
  setItem: async (k: string, v: string) => { window.localStorage.setItem(k, v); },
  removeItem: async (k: string) => { window.localStorage.removeItem(k); },
} : AsyncStorage;

const recovery = createClient(url, key, {
  auth: {
    storageKey,
    storage: {
      getItem: async (k: string) => k === storageKey ? recoverySession : persistentStorage.getItem(k),
      setItem: async (k: string, v: string) => {
        if (k === storageKey) recoverySession = v;
        else await persistentStorage.setItem(k, v);
      },
      removeItem: async (k: string) => {
        if (k === storageKey) recoverySession = null;
        else await persistentStorage.removeItem(k);
      },
    },
    persistSession: true,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

function recoveryRedirect() {
  return Platform.OS === 'web'
    ? window.location.origin + '/reset-password'
    : 'apollofitness://reset-password';
}

let lastCode: string | undefined;
let lastExchange: Promise<string> | undefined;

export async function requestPasswordRecovery(email: string) {
  ensurePkceCrypto();
  const { error } = await recovery.auth.resetPasswordForEmail(email.trim(), { redirectTo: recoveryRedirect() });
  if (error) throw error;
}

export function exchangeRecoveryCode(code: string): Promise<string> {
  // A deep link can mount twice during navigation or development.
  if (lastCode === code && lastExchange) return lastExchange;
  lastCode = code;
  lastExchange = (async () => {
    ensurePkceCrypto();
    const { data, error } = await recovery.auth.exchangeCodeForSession(code);
    if (error || !data.session || !data.user) {
      throw new Error('This reset link is invalid or has expired.');
    }
    return data.user.id;
  })();
  return lastExchange;
}

export async function clearRecoverySession() {
  lastCode = undefined;
  lastExchange = undefined;
  try {
    const { error } = await recovery.auth.signOut({ scope: 'local' });
    return !error;
  } finally {
    recoverySession = null;
  }
}

export async function changeRecoveredPassword(userId: string, password: string) {
  const { data: { session }, error: sessionError } = await recovery.auth.getSession();
  if (sessionError || session?.user.id !== userId) throw new Error('Request a new reset link and try again.');
  const { data, error } = await recovery.auth.updateUser({ password });
  if (error || data.user?.id !== userId) throw error ?? new Error('Could not change your password.');

  // Revoke existing refresh sessions after a successful reset, including the
  // recovery session, without ever copying it into the main app client.
  let revoked = false;
  try {
    const result = await recovery.auth.signOut({ scope: 'global' });
    revoked = !result.error;
  } catch { /* Password was already changed. Clear local recovery state below. */ }
  if (!revoked) {
    try { await recovery.auth.signOut({ scope: 'local' }); } catch { /* Clear in-memory state below. */ }
  }
  recoverySession = null;
  lastCode = undefined;
  lastExchange = undefined;

  let mainSignedOut = true;
  try {
    const { data: { session: current } } = await supabase.auth.getSession();
    if (current?.user.id === userId) {
      const result = await supabase.auth.signOut({ scope: 'local' });
      mainSignedOut = !result.error;
    }
  } catch { mainSignedOut = false; }
  return { revoked, mainSignedOut };
}
