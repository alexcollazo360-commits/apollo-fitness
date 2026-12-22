import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';
import { useOnboardingDraft } from '../../context/OnboardingDraftContext';
import { useProfile } from '../../context/ProfileContext';
import BirthDateFields from '../../components/BirthDateFields';
import { parseBirthDate } from '../../lib/ageEligibility';
import { supabase } from '../../lib/supabase';

export default function OnboardingPersonalInfoScreen() {
  const router = useRouter();
  const { colors } = useAppearance();
  const insets = useSafeAreaInsets();
  const { draft, updateDraft } = useOnboardingDraft();
  const { profile, suggestedDisplayName, session, ageBand, confirmAge } = useProfile();
  const needsAge = ageBand === 'unknown';
  const serverAdult = ageBand === 'adult' && !!session && profile?.id === session.user.id;
  const [birthDate, setBirthDate] = useState('');
  const age = parseBirthDate(birthDate);
  const [accepted, setAccepted] = useState(false);
  const underage = needsAge && age?.band === 'unknown';
  const showAdultFields = serverAdult || (needsAge && age?.band === 'adult');
  const nameEdited = useRef(false);
  const [displayName, setDisplayName] = useState(draft.displayName ?? profile?.displayName ?? suggestedDisplayName);
  const savedHeight = Number(draft.heightInches ?? profile?.heightInches ?? 0);
  const [feet, setFeet] = useState(savedHeight > 0 ? String(Math.floor(savedHeight / 12)) : '');
  const [inches, setInches] = useState(savedHeight > 0 ? String(savedHeight % 12) : '');
  const [currentWeight, setCurrentWeight] = useState(draft.currentWeight ?? (profile?.currentWeight != null ? String(profile.currentWeight) : ''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const advanced = useRef(false);

  // The draft lives above the age-keyed provider tree; it survives remounts as
  // the server changes the user's band from unknown to adult.
  useEffect(() => {
    if (!nameEdited.current && !draft.displayName && !profile?.displayName && suggestedDisplayName) setDisplayName(suggestedDisplayName);
  }, [draft.displayName, profile?.displayName, suggestedDisplayName]);

  useEffect(() => {
    if (serverAdult && !profile?.onboardingCompleted && draft.advanceAfterAge && draft.displayName && draft.heightInches && draft.currentWeight && !advanced.current) {
      advanced.current = true;
      updateDraft({ advanceAfterAge: false });
      router.push('/onboarding/goal');
    }
  }, [serverAdult, profile?.onboardingCompleted, draft.advanceAfterAge, draft.displayName, draft.heightInches, draft.currentWeight, updateDraft, router]);

  function adultDetails() {
    const name = displayName.trim();
    const ft = Number(feet);
    const inch = Number(inches);
    const weight = Number(currentWeight);
    if (!name) { setError('Enter your name.'); return null; }
    if (!feet.trim() || !Number.isInteger(ft) || ft < 3 || ft > 8 ||
        !inches.trim() || !Number.isInteger(inch) || inch < 0 || inch > 11) {
      setError('Enter a valid height in feet and inches.');
      return null;
    }
    if (!currentWeight.trim() || !Number.isFinite(weight) || weight <= 0) {
      setError('Enter a valid current weight.');
      return null;
    }
    return {
      displayName: name, heightInches: String(ft * 12 + inch), currentWeight: String(weight),
      ...(draft.currentWeight && draft.currentWeight !== String(weight) ? { fitnessGoal: undefined, goalWeight: undefined } : {}),
    };
  }

  async function handleContinue() {
    if (lock.current) return;
    setError('');
    if (needsAge) {
      if (!age) { setError('Select a valid date of birth.'); return; }
      if (age.band === 'unknown') { setError('An Apollo Ultra account is not available based on the date you entered.'); return; }
      if (!accepted) { setError('Review and accept the terms and privacy information.'); return; }
      // For an adult, collect the personal details on this same page.
      // Teen users are not asked for weight or height.
      if (age.band === 'adult') {
        const details = adultDetails();
        if (!details) return;
        updateDraft({ ...details, advanceAfterAge: true });
      } else {
        updateDraft({ displayName: undefined, heightInches: undefined, currentWeight: undefined, advanceAfterAge: false });
      }
      lock.current = true;
      setBusy(true);
      try {
        if (!await confirmAge(age.date)) {
          updateDraft({ advanceAfterAge: false });
          setError('Could not confirm eligibility. Check your connection and try again.');
        }
      } catch {
        updateDraft({ advanceAfterAge: false });
        setError('Could not confirm eligibility. Please try again.');
      } finally {
        lock.current = false;
        setBusy(false);
      }
      return;
    }
    if (!serverAdult || profile?.onboardingCompleted) return;
    const details = adultDetails();
    if (!details) return;
    updateDraft({ ...details, advanceAfterAge: false });
    router.push('/onboarding/goal');
  }

  const inputStyle = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }];
  const legalLink = (label: string, href: Href) => (
    <Pressable accessibilityRole="link" disabled={busy} onPress={() => router.push(href)} style={styles.link}>
      <Text style={{ color: colors.primary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.form}>
        <Text style={[styles.brand, { color: colors.primary }]}>APOLLO ULTRA</Text>
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Tell us about yourself.</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Set up your profile for an age-appropriate experience.</Text>
        </View>
        {needsAge && <View style={styles.group}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Date of birth</Text>
          <BirthDateFields value={birthDate} disabled={busy} onChange={value => {
            setBirthDate(value); setError('');
            if (parseBirthDate(value)?.band !== 'adult') {
              setFeet(''); setInches(''); setCurrentWeight(''); setDisplayName('');
            } else if (!nameEdited.current) setDisplayName(suggestedDisplayName);
          }} />
          <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 20 }}>Used to confirm eligibility. Your birthdate is kept private.</Text>
          {underage ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontWeight: '600', lineHeight: 21 }}>An Apollo Ultra account is not available based on the date you entered.</Text> : null}
        </View>}
        {showAdultFields && <>
          <View style={styles.group}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Name</Text>
            <TextInput accessibilityLabel="Name" value={displayName} editable={!busy}
              onChangeText={value => { nameEdited.current = true; setDisplayName(value); setError(''); }}
              placeholder="Your name" placeholderTextColor={colors.textSecondary} autoCapitalize="words" autoCorrect={false} style={inputStyle} />
          </View>
          <View style={styles.group}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Height</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <TextInput accessibilityLabel="Height feet" value={feet} onChangeText={setFeet} keyboardType="number-pad" maxLength={1} editable={!busy} placeholder="Feet" placeholderTextColor={colors.textSecondary} style={inputStyle} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <TextInput accessibilityLabel="Height inches" value={inches} onChangeText={setInches} keyboardType="number-pad" maxLength={2} editable={!busy} placeholder="Inches" placeholderTextColor={colors.textSecondary} style={inputStyle} />
              </View>
            </View>
          </View>
          <View style={styles.group}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Current weight (lb)</Text>
            <TextInput accessibilityLabel="Current weight in pounds" value={currentWeight} onChangeText={setCurrentWeight} keyboardType="decimal-pad" editable={!busy} placeholder="Pounds" placeholderTextColor={colors.textSecondary} style={inputStyle} />
          </View>
        </>}
        {needsAge && !underage && <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {legalLink('Terms of Service', '/legal/terms')}
            {legalLink('Privacy Policy', '/legal/privacy')}
          </View>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} disabled={busy}
            onPress={() => setAccepted(value => !value)} style={[styles.consent, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Ionicons name={accepted ? 'checkbox' : 'square-outline'} size={25} color={colors.primary} />
            <Text style={{ flex: 1, color: colors.text, lineHeight: 21 }}>I agree to the Terms and acknowledge the Privacy Policy.</Text>
          </Pressable>
        </>}
        {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, lineHeight: 21 }}>{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={busy || underage || (!needsAge && !serverAdult)}
          onPress={() => void handleContinue()}
          style={[styles.primary, { backgroundColor: colors.primary, opacity: busy || underage || (!needsAge && !serverAdult) ? 0.5 : 1 }]}>
          {busy ? <ActivityIndicator color={colors.background} /> : <Text style={{ color: colors.background, fontWeight: '700', fontSize: 16 }}>Continue</Text>}
        </Pressable>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>
          <Pressable disabled={busy} accessibilityRole="button" onPress={() => void supabase.auth.signOut()} style={styles.link}>
            <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Sign out</Text>
          </Pressable>
          <Pressable disabled={busy} accessibilityRole="button" onPress={() => router.push('/profile/delete-account' as Href)} style={styles.link}>
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete account</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 24, alignItems: 'center' },
  form: { width: '100%', maxWidth: 440, gap: 18 },
  brand: { fontSize: 13, fontWeight: '800', letterSpacing: 2, marginBottom: 12 },
  title: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { fontSize: 16, lineHeight: 23 },
  group: { gap: 7 },
  label: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 54, paddingHorizontal: 14, fontSize: 16 },
  consent: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1 },
  primary: { minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
});
