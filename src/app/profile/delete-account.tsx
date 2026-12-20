import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppCard from '../../components/AppCard';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import { appleDeletionAvailable, getAppleDeletionCode } from '../../lib/appleDeletion';
import { clearDeletedAccountData, deleteMyAccount } from '../../lib/accountDeletion';
import { supabase } from '../../lib/supabase';

export default function DeleteAccountScreen() {
  const { session } = useProfile();
  if (!session?.user.id) return null;
  const userId = session.user.id;
  const apple = session.user.identities?.find(identity => identity.provider === 'apple');
  const linked = !!apple || session.user.app_metadata?.provider === 'apple'
    || (Array.isArray(session.user.app_metadata?.providers) && session.user.app_metadata.providers.includes('apple'));
  const subject = typeof apple?.identity_data?.sub === 'string' ? apple.identity_data.sub : undefined;
  return <DeleteAccountForm key={userId} userId={userId} appleLinked={linked} appleSubject={subject} />;
}
function DeleteAccountForm({ userId, appleLinked, appleSubject }: { userId: string; appleLinked: boolean; appleSubject?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);
  const [available, setAvailable] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const lock = useRef(false);
  useEffect(() => { void appleDeletionAvailable().then(setAvailable).catch(() => setAvailable(false)); }, []);

  async function signOutAfterDeletion() {
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    if (signOutError) { setError('Your server account has been deleted, but local sign-out failed. Try again below.'); return false; }
    router.replace('/auth/login');
    return true;
  }
  async function confirm() {
    if (confirmation !== 'DELETE' || lock.current || deleted || (appleLinked && !available && !manual)) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const { data: { session: current }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || current?.user.id !== userId) { setError('Your session changed. Sign in again.'); return; }
      let appleCode: string | undefined;
      if (appleLinked && !manual) {
        try { appleCode = await getAppleDeletionCode(appleSubject); }
        catch { setError('Apple authorization was not completed. You can retry or choose manual revocation. No deletion request was sent.'); return; }
      }
      const result = await deleteMyAccount({ appleCode, appleManual: appleLinked && manual });
      if (!result.ok) {
        setError(result.code === 'IN_PROGRESS' ? 'A deletion request is already running. Wait and try again.'
          : result.code.startsWith('APPLE_') ? 'Apple authorization could not be revoked. Retry, or choose manual revocation to continue.'
          : result.code === 'UNAUTHORIZED' ? 'Your session expired. Sign in again to retry.'
          : 'Deletion was not confirmed. Some progress photos may already have been removed. Retry or contact inquiries@arellis.org.');
        return;
      }
      setDeleted(true);
      const clean = await clearDeletedAccountData(userId);
      const message = 'Your Apollo Ultra account and active server records have been deleted.'
        + (result.appleManualRequired ? ' To revoke Apple authorization, open your Apple Account settings > Sign in with Apple > Apollo Ultra > Stop Using Sign in with Apple.' : '')
        + (!clean ? ' Some local cleanup could not be confirmed. Clear the app’s data or uninstall it to remove remaining local cache.' : '');
      if (Platform.OS === 'web') window.alert(message);
      else Alert.alert('Account deleted', message);
      await signOutAfterDeletion();
    } catch { setError('Unable to confirm deletion. Please retry or contact inquiries@arellis.org.'); }
    finally { lock.current = false; setBusy(false); }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 20, gap: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.back()}><Ionicons name="chevron-back" size={25} color={colors.text} accessibilityLabel="Back" /></Pressable>
      <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 26, fontWeight: '800' }}>Delete account</Text>
      <AppCard>
        <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 17 }}>This cannot be undone.</Text>
        <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>Your eligibility declaration, profile, meal journal, food records, recipes, workouts, routes, weight history, plans and uploaded progress photos will be removed from active server records. Original photos and data in Apple Health or Health Connect are unaffected.</Text>
        <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>Limited records may remain in backups or logs as explained in the Privacy Policy.</Text>
      </AppCard>
      {appleLinked && !deleted && <AppCard>
        <Text style={{ color: colors.text, fontWeight: '700' }}>Sign in with Apple</Text>
        <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>We will ask Apple to authorize revocation when available. If that fails or is unavailable, you may still delete your Apollo account and revoke access yourself.</Text>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: manual }} disabled={busy} onPress={() => setManual(value => !value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name={manual ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
          <Text style={{ color: colors.text, flex: 1 }}>I will revoke Apollo Ultra manually in Apple Account settings.</Text>
        </Pressable>
        {manual && <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>Open your Apple Account settings, choose Sign in with Apple, select Apollo Ultra and stop using Sign in with Apple. This is separate from deleting your Apollo account.</Text>}
      </AppCard>}
      {!deleted && <>
        <Text style={{ color: colors.text, fontWeight: '700' }}>Type DELETE to confirm</Text>
        <TextInput accessibilityLabel="Type DELETE to confirm" value={confirmation} onChangeText={setConfirmation} editable={!busy} autoCapitalize="characters" autoCorrect={false}
          style={{ padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 12, color: colors.text, backgroundColor: colors.surface }} />
      </>}
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy || (!deleted && (confirmation !== 'DELETE' || (appleLinked && !available && !manual)))} onPress={() => void (deleted ? signOutAfterDeletion() : confirm())}
        style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: busy || (!deleted && (confirmation !== 'DELETE' || (appleLinked && !available && !manual))) ? 0.45 : 1 }}>
        {busy ? <ActivityIndicator color={colors.danger} /> : <Text style={{ color: colors.danger, fontWeight: '800' }}>{deleted ? 'Return to sign in' : 'Permanently delete my account'}</Text>}
      </Pressable>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('mailto:inquiries@arellis.org?subject=Apollo%20Ultra%20account%20deletion').catch(() => {})}><Text style={{ color: colors.primary }}>Need help? inquiries@arellis.org</Text></Pressable>
    </ScrollView>
  );
}
