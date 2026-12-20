import { useRouter, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { parseBirthDate } from '../lib/ageEligibility';
import { LEGAL_VERSION } from '../lib/legalContent';
import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppearance } from '../context/AppearanceContext';
import { supabase } from '../lib/supabase';
import { continueWithGoogle } from '../lib/socialAuth';
import AppleSignInButton from './AppleSignInButton';
import { ensurePkceCrypto } from '../lib/pkceCrypto';

export default function AuthScreen({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const signup = mode === 'signup';
  const [birthDate, setBirthDate] = useState('');
  const [ageBlocked, setAgeBlocked] = useState(false);
  const age = parseBirthDate(birthDate);
  const ageEligible = !!age && age.band !== 'unknown' && !ageBlocked;
  const [accepted, setAccepted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'email' | 'google' | 'apple' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const locked = useRef(false);

  function begin(type: 'email' | 'google' | 'apple') {
    if (locked.current) return false;
    locked.current = true;
    setBusy(type);
    setError('');
    setNotice('');
    return true;
  }

  function finish() {
    locked.current = false;
    setBusy(null);
  }

  async function submit() {
    if (signup && !ageEligible) { setError('Please complete the date of birth check.'); return; }
    if (signup && (!accepted || !ageEligible)) { setError('Please confirm the terms and privacy notice.'); return; }
    if (!begin('email')) return;
    try {
      if (!email.trim() || !password) {
        setError('Enter your email address and password.');
        return;
      }
      if (signup && password.length < 6) {
        setError('Use a password with at least 6 characters.');
        return;
      }
      if (signup) {
        ensurePkceCrypto();
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { legal_version: LEGAL_VERSION, legal_acknowledged_at: new Date().toISOString() } } });
        if (authError) throw authError;
        if (!data.session) {
          setNotice('Check your email to confirm your address, then return here to sign in.');
        }
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        if (!data.session) throw new Error('No session was created.');
      }
      // AppNavigator and ProfileProvider handle routing for every sign-in method.
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(message.toLowerCase().includes('invalid login credentials')
        ? 'Incorrect email or password.'
        : message.toLowerCase().includes('email not confirmed')
          ? 'Confirm your email address before signing in.'
          : message || 'Authentication failed. Please try again.');
    } finally {
      finish();
    }
  }

  async function google() {
    if (!ageEligible) { setError('Please complete the date of birth check.'); return; }
    if (!accepted) { setError('Please confirm the terms and privacy notice.'); return; }
    if (!begin('google')) return;
    try {
      await continueWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google sign-in failed. Please try again.');
    } finally {
      finish();
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.form}>
          <Text style={[styles.brand, { color: colors.primary }]}>APOLLO ULTRA</Text>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{signup ? 'Create your account' : 'Welcome back'}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{signup ? 'Set up your fitness profile.' : 'Sign in to continue.'}</Text>

          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.textSecondary }}>For account creation or social sign-in, enter your date of birth.</Text>
            <TextInput accessibilityLabel="Date of birth, year month day" style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} value={birthDate} onChangeText={setBirthDate} editable={!busy && !ageBlocked} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textSecondary} autoCapitalize="none" maxLength={10} onEndEditing={() => { if (age?.band === 'unknown') setAgeBlocked(true); }} />
            {ageBlocked ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>Account creation is not available based on the date entered.</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <Pressable accessibilityRole="link" onPress={() => router.push('/legal/terms' as Href)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Terms of Service</Text></Pressable>
              <Pressable accessibilityRole="link" onPress={() => router.push('/legal/privacy' as Href)}><Text style={{ color: colors.primary, fontWeight: '700' }}>Privacy Policy</Text></Pressable>
            </View>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} disabled={!!busy} onPress={() => setAccepted(value => !value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name={accepted ? 'checkbox' : 'square-outline'} size={23} color={colors.primary} />
              <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 13 }}>I agree to the Terms and acknowledge the Privacy Policy. Required for account creation or social sign-in.</Text>
            </Pressable>
          </View>
          <View style={styles.social}>
            <AppleSignInButton disabled={!!busy || !accepted || !ageEligible} onError={setError} onBusy={(value) => { if (value) begin('apple'); else finish(); }} />
            <Pressable accessibilityRole="button" disabled={!!busy || !accepted || !ageEligible} onPress={() => void google()} style={[styles.providerButton, { backgroundColor: colors.surface, borderColor: colors.border, opacity: busy ? 0.6 : 1 }]}>
              <Text style={[styles.buttonLabel, { color: colors.text }]}>Continue with Google</Text>
            </Pressable>
          </View>
          <View style={styles.divider}><View style={[styles.line, { backgroundColor: colors.border }]} /><Text style={{ color: colors.textSecondary }}>or use email</Text><View style={[styles.line, { backgroundColor: colors.border }]} /></View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>EMAIL</Text>
          <TextInput accessibilityLabel="Email" style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} value={email} onChangeText={(v) => { setEmail(v); setError(''); }} editable={!busy} placeholder="you@example.com" placeholderTextColor={colors.textSecondary} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Text style={[styles.label, { color: colors.textSecondary }]}>PASSWORD</Text>
          <TextInput accessibilityLabel="Password" style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} value={password} onChangeText={(v) => { setPassword(v); setError(''); }} editable={!busy} placeholder={signup ? 'At least 6 characters' : 'Enter password'} placeholderTextColor={colors.textSecondary} secureTextEntry autoCapitalize="none" autoComplete={signup ? 'new-password' : 'current-password'} textContentType={signup ? 'newPassword' : 'password'} onSubmitEditing={() => void submit()} />
          {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
          {notice ? <Text accessibilityRole="alert" style={{ color: colors.text }}>{notice}</Text> : null}
          <Pressable accessibilityRole="button" disabled={!!busy || (signup && (!accepted || !ageEligible))} onPress={() => void submit()} style={[styles.primaryButton, { backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]}>
            {busy === 'email' ? <ActivityIndicator color={colors.background} /> : <Text style={[styles.buttonLabel, { color: colors.background }]}>{signup ? 'Create account' : 'Sign in'}</Text>}
          </Pressable>
          {busy && busy !== 'email' ? <ActivityIndicator color={colors.primary} /> : null}
          <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => router.replace(signup ? '/auth/login' : '/auth/signup')}>
            <Text style={[styles.link, { color: colors.primary }]}>{signup ? 'Already have an account? Sign in' : 'New to Apollo Ultra? Create an account'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  form: { width: '100%', maxWidth: 440, gap: 12 },
  brand: { fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  title: { fontSize: 30, fontWeight: '800' },
  subtitle: { fontSize: 15, marginBottom: 8 },
  social: { gap: 10 },
  providerButton: { borderRadius: 12, borderWidth: 1, minHeight: 50, justifyContent: 'center', alignItems: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 },
  line: { flex: 1, height: 1 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 50, paddingHorizontal: 14, fontSize: 16 },
  primaryButton: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonLabel: { fontSize: 16, fontWeight: '700' },
  link: { textAlign: 'center', fontWeight: '600', paddingVertical: 12 },
});
