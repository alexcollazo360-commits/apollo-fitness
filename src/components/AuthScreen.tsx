import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { ensurePkceCrypto } from '../lib/pkceCrypto';
import { continueWithGoogle } from '../lib/socialAuth';
import { supabase } from '../lib/supabase';
import AppleSignInButton from './AppleSignInButton';

type Step = 'method' | 'email';
type Busy = 'email' | 'google' | 'apple';

export default function AuthScreen({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const signup = mode === 'signup';
  const [step, setStep] = useState<Step>('method');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);

  function begin(type: Busy) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(type);
    setError('');
    setNotice('');
    return true;
  }
  function finish() { lock.current = false; setBusy(null); }

  const back = useCallback(() => {
    if (lock.current) return true;
    setError('');
    setNotice('');
    if (signup && step === 'email') {
      setStep('method');
      return true;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/auth');
    return true;
  }, [router, signup, step]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [back]));

  async function submit() {
    if (!begin('email')) return;
    try {
      if (!email.trim() || !password) { setError('Enter your email address and password.'); return; }
      if (signup && password.length < 6) { setError('Use a password with at least 6 characters.'); return; }
      if (signup) {
        ensurePkceCrypto();
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(), password,
        });
        if (authError) throw authError;
        if (!data.session) {
          setPassword('');
          setNotice('Check your email to confirm your address, then sign in.');
        }
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        if (!data.session) throw new Error('No session was created.');
      }
      // Root routing and the server eligibility check remain authoritative.
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(message.toLowerCase().includes('invalid login credentials') ? 'Incorrect email or password.'
        : message.toLowerCase().includes('email not confirmed') ? 'Confirm your email address before signing in.'
        : message || 'Authentication failed. Please try again.');
    } finally { finish(); }
  }

  async function google() {
    if (!begin('google')) return;
    try { await continueWithGoogle(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Google sign-in failed. Please try again.'); }
    finally { finish(); }
  }

  const inputStyle = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }];
  const primary = (label: string, action: () => void, disabled = false, loading = false) => (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={action}
      style={[styles.primary, { backgroundColor: colors.primary, opacity: disabled ? 0.55 : 1 }]}>
      {loading ? <ActivityIndicator color={colors.background} /> : <Text style={[styles.buttonLabel, { color: colors.background }]}>{label}</Text>}
    </Pressable>
  );
  const link = (label: string, action: () => void) => (
    <Pressable accessibilityRole="button" disabled={!!busy} onPress={action} style={styles.linkHit}>
      <Text style={[styles.link, { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
  const social = (
    <View style={{ gap: 10 }}>
      <AppleSignInButton disabled={!!busy} onError={setError}
        onBusy={value => { if (value) begin('apple'); else finish(); }} />
      <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void google()}
        style={[styles.providerButton, { backgroundColor: colors.surface, borderColor: colors.border, opacity: busy ? 0.6 : 1 }]}>
        <Ionicons name="logo-google" size={21} color={colors.text} />
        <Text style={[styles.buttonLabel, { color: colors.text }]}>Continue with Google</Text>
      </Pressable>
      {busy && busy !== 'email' ? <ActivityIndicator color={colors.primary} /> : null}
    </View>
  );
  const divider = (
    <View style={styles.divider}>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <Text style={{ color: colors.textSecondary }}>or</Text>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
    </View>
  );
  const credentials = (
    <View style={{ gap: 12 }}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>Email address</Text>
      <TextInput accessibilityLabel="Email address" style={inputStyle} value={email}
        onChangeText={v => { setEmail(v); setError(''); }} editable={!busy}
        placeholder="you@example.com" placeholderTextColor={colors.textSecondary}
        autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Text style={[styles.label, { color: colors.textSecondary }]}>Password</Text>
      <View style={[styles.passwordRow, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <TextInput accessibilityLabel="Password" style={[styles.passwordInput, { color: colors.text }]}
          value={password} onChangeText={v => { setPassword(v); setError(''); }} editable={!busy}
          placeholder={signup ? 'At least 6 characters' : 'Enter password'} placeholderTextColor={colors.textSecondary}
          secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false}
          autoComplete={signup ? 'new-password' : 'current-password'}
          textContentType={signup ? 'newPassword' : 'password'} onSubmitEditing={() => void submit()} />
        <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          onPress={() => setShowPassword(value => !value)} hitSlop={8} style={{ padding: 12 }}>
          <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textSecondary} />
        </Pressable>
      </View>
      {primary(signup ? 'Create account' : 'Sign in', () => void submit(), !!busy, busy === 'email')}
    </View>
  );
  const title = !signup ? 'Welcome back.' : step === 'method' ? 'Choose how to join.' : 'Create your account.';
  const description = !signup ? 'Sign in to your Apollo Ultra account.' : step === 'method' ? 'Use your email or an existing account.' : 'Enter your email and choose a password.';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.form}>
          <View style={styles.nav}>
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" disabled={!!busy} onPress={back}
              style={[styles.back, { borderColor: colors.border, backgroundColor: colors.surface }]}>
              <Ionicons name="arrow-back" size={23} color={colors.text} />
            </Pressable>
            <Text style={[styles.brand, { color: colors.primary }]}>APOLLO ULTRA</Text>
          </View>
          <View style={{ gap: 9, marginTop: 16, marginBottom: 12 }}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{description}</Text>
          </View>

          {!signup ? <>
            {credentials}
            {link('Forgot password?', () => router.push('/auth/forgot-password' as Href))}
            {divider}
            {social}
            {link('New to Apollo Ultra? Create an account', () => router.push('/auth/signup'))}
          </> : step === 'method' ? <>
            {primary('Continue with email', () => setStep('email'), !!busy)}
            {divider}
            {social}
            <Text style={{ color: colors.textSecondary, lineHeight: 20 }}>Before using Apollo Ultra, complete your profile and review our terms and privacy information.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
              {link('Terms of Service', () => router.push('/legal/terms' as Href))}
              {link('Privacy Policy', () => router.push('/legal/privacy' as Href))}
            </View>
          </> : <>
            {credentials}
            {notice ? link('Go to sign in', () => router.replace('/auth/login')) : null}
          </>}
          {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, lineHeight: 21 }}>{error}</Text> : null}
          {notice ? <Text accessibilityRole="alert" style={{ color: colors.text, lineHeight: 21 }}>{notice}</Text> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24 },
  form: { width: '100%', maxWidth: 440, gap: 18 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 10 },
  back: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  title: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 54, paddingHorizontal: 14, fontSize: 16 },
  passwordRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, minHeight: 54 },
  passwordInput: { flex: 1, minHeight: 52, paddingHorizontal: 14, fontSize: 16 },
  primary: { minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  providerButton: { minHeight: 54, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, gap: 12 },
  buttonLabel: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 4 },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  linkHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  link: { textAlign: 'center', fontWeight: '600', fontSize: 15 },
  consentBox: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1 },
});
