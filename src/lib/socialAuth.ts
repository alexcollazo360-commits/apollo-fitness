import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from './supabase';
import { ensurePkceCrypto } from './pkceCrypto';

const NATIVE_CALLBACK = 'apollofitness://auth/callback';

function callbackUrl() {
  return Platform.OS === 'web' ? `${window.location.origin}/auth/callback` : NATIVE_CALLBACK;
}

// The browser session and the callback screen may both receive the same code.
// Share the exchange promise so a single-use code is never exchanged twice.
let lastCode: string | undefined;
let lastExchange: Promise<void> | undefined;

export function exchangeAuthCode(code: string): Promise<void> {
  if (lastCode === code && lastExchange) return lastExchange;
  lastCode = code;
  lastExchange = (async () => {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) throw new Error('Could not complete sign-in. Please start again.');
  })();
  return lastExchange;
}

export async function continueWithGoogle(): Promise<void> {
  ensurePkceCrypto();
  const redirectTo = callbackUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error || !data.url) throw new Error('Google sign-in could not start. Please try again.');

  if (Platform.OS === 'web') {
    window.location.assign(data.url);
    return;
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;

  const url = new URL(result.url);
  const expected = new URL(redirectTo);
  if (url.protocol !== expected.protocol || url.host !== expected.host || url.pathname !== expected.pathname) {
    throw new Error('Unexpected authentication redirect. Please try again.');
  }
  const code = url.searchParams.get('code');
  if (url.searchParams.has('error') || !code) {
    throw new Error('Google sign-in did not finish. Please try again.');
  }
  await exchangeAuthCode(code);
}
