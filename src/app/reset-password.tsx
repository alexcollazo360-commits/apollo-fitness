import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { changeRecoveredPassword, clearRecoverySession, exchangeRecoveryCode } from '../lib/passwordRecovery';

export default function ResetPassword() {
  const router = useRouter();
  const { colors } = useAppearance();
  const { session } = useProfile();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ code?: string; error?: string; error_code?: string }>();
  const code = typeof params.code === 'string' ? params.code : '';
  const hasError = !!(params.error || params.error_code);
  const [status, setStatus] = useState<'checking' | 'ready' | 'invalid' | 'done'>('checking');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    setUserId('');
    setPassword('');
    setConfirmation('');
    setError('');
    if (!code || hasError) {
      setStatus('invalid');
      return;
    }
    setStatus('checking');
    void exchangeRecoveryCode(code).then(id => {
      if (active) { setUserId(id); setStatus('ready'); }
    }, () => {
      if (active) setStatus('invalid');
    });
    return () => { active = false; };
  }, [code, hasError]);

  async function submit() {
    if (lock.current || status !== 'ready' || !userId) return;
    if (password.length < 6) { setError('Use at least 6 characters for your new password.'); return; }
    if (password !== confirmation) { setError('Passwords do not match.'); return; }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await changeRecoveredPassword(userId, password);
      setPassword('');
      setConfirmation('');
      setNotice(result.revoked && result.mainSignedOut ? 'Your password has been updated. Sign in with your new password.' : 'Your password has been updated. We could not confirm that all previous sessions were signed out.');
      setStatus('done');
    } catch {
      setError('Could not update your password. Check the password requirements or request a new reset link.');
    } finally { lock.current = false; setBusy(false); }
  }

  async function exit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await clearRecoverySession();
    } catch { /* Recovery session is isolated from normal app access. */ }
    finally {
      lock.current = false;
      setBusy(false);
      if (session?.user.id) router.replace('/');
      else router.replace('/auth/login');
    }
  }

  const passwordStyle = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }];
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: insets.top + 30, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.form}>
        <Ionicons name={status === 'done' ? 'checkmark-circle-outline' : 'lock-closed-outline'} size={44} color={colors.primary} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {status === 'checking' ? 'Verifying your link…' : status === 'invalid' ? 'Reset link unavailable.' : status === 'done' ? 'Password updated.' : 'Set a new password.'}
        </Text>
        {status === 'checking' ? <ActivityIndicator size="large" color={colors.primary} /> : status === 'invalid' ? (
          <Text accessibilityRole="alert" style={{ color: colors.textSecondary, lineHeight: 23 }}>This link could not be verified. It may have expired, been used already, or been opened on a different device or browser. Request a new link from Sign in.</Text>
        ) : status === 'done' ? (
          <Text style={{ color: colors.textSecondary, lineHeight: 23 }}>{notice}</Text>
        ) : <>
          <Text style={{ color: colors.textSecondary, lineHeight: 23 }}>Choose a new password for your Apollo Ultra account.</Text>
          <Text style={[styles.label, { color: colors.textSecondary }]}>New password</Text>
          <TextInput accessibilityLabel="New password" value={password} onChangeText={value => { setPassword(value); setError(''); }}
            style={passwordStyle} editable={!busy} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
            autoComplete="new-password" textContentType="newPassword" placeholder="At least 6 characters" placeholderTextColor={colors.textSecondary} />
          <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm password</Text>
          <TextInput accessibilityLabel="Confirm new password" value={confirmation} onChangeText={value => { setConfirmation(value); setError(''); }}
            style={passwordStyle} editable={!busy} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
            autoComplete="new-password" textContentType="newPassword" placeholder="Repeat new password" placeholderTextColor={colors.textSecondary}
            onSubmitEditing={() => void submit()} />
          <Pressable accessibilityRole="button" onPress={() => setVisible(value => !value)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>{visible ? 'Hide passwords' : 'Show passwords'}</Text>
          </Pressable>
          {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, lineHeight: 21 }}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={[styles.primary, { backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]}>
            {busy ? <ActivityIndicator color={colors.background} /> : <Text style={[styles.label, { color: colors.background }]}>Update password</Text>}
          </Pressable>
        </>}
        {status !== 'checking' ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void exit()} style={[styles.link, status === 'done' && { backgroundColor: colors.primary }]}>
          <Text style={[styles.label, { color: status === 'done' ? colors.background : colors.primary, textAlign: 'center' }]}>
            {session?.user.id ? 'Return to Apollo Ultra' : 'Return to sign in'}
          </Text>
        </Pressable> : null}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  form: { width: '100%', maxWidth: 440, gap: 16 },
  title: { fontSize: 34, lineHeight: 40, fontWeight: '800' },
  label: { fontSize: 15, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 54, fontSize: 16, paddingHorizontal: 14 },
  primary: { minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
});
