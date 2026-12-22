import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';
import { requestPasswordRecovery } from '../../lib/passwordRecovery';

export default function ForgotPassword() {
  const router = useRouter();
  const { colors } = useAppearance();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function submit() {
    if (lock.current) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await requestPasswordRecovery(email);
      setSent(true);
    } catch {
      setError('We could not send a reset link right now. Please wait and try again.');
    } finally { lock.current = false; setBusy(false); }
  }

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.form}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to sign in" disabled={busy} onPress={() => router.replace('/auth/login')}
          style={[styles.back, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="arrow-back" size={23} color={colors.text} />
        </Pressable>
        <Ionicons name={sent ? 'mail-open-outline' : 'lock-closed-outline'} size={42} color={colors.primary} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{sent ? 'Check your email.' : 'Forgot your password?'}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 16, lineHeight: 24 }}>
          {sent ? 'If an account exists for that address, you will receive a reset link. Open it on the same device or browser where you requested it.' : 'Enter your account email address and we will send you a secure password reset link.'}
        </Text>
        {!sent ? <>
          <Text style={{ fontWeight: '600', color: colors.textSecondary }}>Email address</Text>
          <TextInput accessibilityLabel="Email address" value={email} onChangeText={value => { setEmail(value); setError(''); }}
            editable={!busy} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
            textContentType="emailAddress" placeholder="you@example.com" placeholderTextColor={colors.textSecondary}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]} onSubmitEditing={() => void submit()} />
          {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()}
            style={[styles.primary, { backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]}>
            {busy ? <ActivityIndicator color={colors.background} /> : <Text style={[styles.label, { color: colors.background }]}>Send reset link</Text>}
          </Pressable>
        </> : <Pressable accessibilityRole="button" onPress={() => setSent(false)} style={styles.linkHit}>
          <Text style={{ color: colors.primary, fontWeight: '600', textAlign: 'center' }}>Use a different email</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.replace('/auth/login')} style={styles.linkHit}>
          <Text style={{ color: colors.primary, fontWeight: '600', textAlign: 'center' }}>Return to sign in</Text>
        </Pressable>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 24, alignItems: 'center' },
  form: { width: '100%', maxWidth: 440, gap: 18 },
  back: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 25 },
  title: { fontSize: 34, fontWeight: '800', lineHeight: 40 },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 54, fontSize: 16, paddingHorizontal: 14 },
  primary: { minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '700' },
  linkHit: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
