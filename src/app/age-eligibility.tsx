import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { parseBirthDate } from '../lib/ageEligibility';
import { supabase } from '../lib/supabase';

export default function AgeEligibilityScreen() {
  const router = useRouter();
  const { colors } = useAppearance();
  const { confirmAge } = useProfile();
  const insets = useSafeAreaInsets();
  const [birthDate,setBirthDate] = useState('');
  const [accepted,setAccepted] = useState(false);
  const [busy,setBusy] = useState(false);
  const [blocked,setBlocked] = useState(false);
  const [error,setError] = useState('');
  const lock = useRef(false);
  async function submit() {
    if (lock.current || blocked || !accepted) return;
    const result = parseBirthDate(birthDate);
    if (!result) { setError('Enter a valid date in YYYY-MM-DD format.'); return; }
    if (result.band === 'unknown') { setBlocked(true); setError('An Apollo Ultra account is not available based on the date you entered. You can delete your account below.'); return; }
    lock.current = true; setBusy(true); setError('');
    try { if (!await confirmAge(result.date)) setError('Could not confirm eligibility. Check your connection and try again.'); }
    catch { setError('Could not confirm eligibility. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent:'center', gap:16, paddingHorizontal:24, paddingTop:insets.top+24, paddingBottom:insets.bottom+24, backgroundColor:colors.background }}>
    <Text style={{color:colors.primary,fontWeight:'800',letterSpacing:2}}>APOLLO ULTRA</Text>
    <Text accessibilityRole="header" style={{color:colors.text,fontSize:30,fontWeight:'800'}}>Confirm your date of birth</Text>
    <Text style={{color:colors.textSecondary,lineHeight:21}}>We use your date of birth to confirm eligibility and choose age-appropriate features. It is kept private in your account.</Text>
    <TextInput value={birthDate} onChangeText={setBirthDate} editable={!busy&&!blocked} accessibilityLabel="Date of birth, year month day" placeholder="YYYY-MM-DD" placeholderTextColor={colors.textSecondary} autoCapitalize="none" maxLength={10} style={{ borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,color:colors.text,borderRadius:12,padding:14,fontSize:17 }} />
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
      <Pressable onPress={()=>router.push('/legal/terms' as Href)}><Text style={{color:colors.primary,fontWeight:'700'}}>Terms of Service</Text></Pressable>
      <Pressable onPress={()=>router.push('/legal/privacy' as Href)}><Text style={{color:colors.primary,fontWeight:'700'}}>Privacy Policy</Text></Pressable>
    </View>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted}} disabled={busy||blocked} onPress={()=>setAccepted(v=>!v)} style={{flexDirection:'row',gap:12,alignItems:'center'}}>
      <Text style={{color:colors.primary,fontSize:23}}>{accepted?'☑':'☐'}</Text><Text style={{color:colors.text,flex:1}}>I agree to the Terms and acknowledge the Privacy Policy.</Text>
    </Pressable>
    {!!error&&<Text accessibilityRole="alert" style={{color:colors.danger,lineHeight:21}}>{error}</Text>}
    <Pressable accessibilityRole="button" disabled={!accepted||busy||blocked} onPress={()=>void submit()} style={{padding:14,borderRadius:12,alignItems:'center',backgroundColor:colors.primary,opacity:!accepted||busy||blocked?0.5:1}}>
      {busy?<ActivityIndicator color={colors.background}/>:<Text style={{color:colors.background,fontWeight:'800'}}>Continue</Text>}
    </Pressable>
    <Pressable disabled={busy} onPress={()=>router.push('/profile/delete-account' as Href)}><Text style={{color:colors.danger,textAlign:'center',padding:10}}>Delete account</Text></Pressable>
    <Pressable disabled={busy} onPress={()=>void supabase.auth.signOut()}><Text style={{color:colors.textSecondary,textAlign:'center',padding:10}}>Sign out</Text></Pressable>
    <Text style={{color:colors.textSecondary,textAlign:'center',fontSize:13}}>If your date of birth is incorrect, contact inquiries@arellis.org.</Text>
  </ScrollView>;
}
