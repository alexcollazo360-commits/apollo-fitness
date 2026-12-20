import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useAppearance } from '../../context/AppearanceContext';
import { exchangeAuthCode } from '../../lib/socialAuth';

export default function AuthCallback() {
  const { colors } = useAppearance();
  const router = useRouter();
  const { code, error } = useLocalSearchParams<{ code?: string; error?: string }>();
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let mounted = true;
    if (error || typeof code !== 'string' || !code) {
      setFailure('Sign-in was not completed. Please start again.');
      return;
    }
    void exchangeAuthCode(code).catch(() => {
      if (mounted) setFailure('Sign-in expired or could not be completed. Please start again.');
    });
    return () => { mounted = false; };
  }, [code, error]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 }}>
      {failure ? <>
        <Text accessibilityRole="alert" style={{ color: colors.text, textAlign: 'center' }}>{failure}</Text>
        <Pressable onPress={() => router.replace('/auth/login')}><Text style={{ color: colors.primary, fontWeight: '700' }}>Back to sign in</Text></Pressable>
      </> : <>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={{ color: colors.text }}>Completing sign-in…</Text>
      </>}
    </View>
  );
}
