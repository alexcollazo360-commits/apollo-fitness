import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { supabase } from '../lib/supabase';
import { useAppearance } from '../context/AppearanceContext';

type Props = {
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onError: (message: string) => void;
};

export default function AppleSignInButton({ disabled, onBusy, onError }: Props) {
  const { resolvedAppearance } = useAppearance();
  const [available, setAvailable] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    let mounted = true;
    void AppleAuthentication.isAvailableAsync().then(
      (result) => { if (mounted) setAvailable(result); },
      () => { if (mounted) setAvailable(false); }
    );
    return () => { mounted = false; };
  }, []);

  async function signIn() {
    if (disabled || busy.current) return;
    busy.current = true;
    onError('');
    onBusy(true);
    try {
      const nonce = Array.from(await Crypto.getRandomBytesAsync(32), (part) => part.toString(16).padStart(2, '0')).join('');
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (!credential.identityToken) throw new Error('Missing Apple identity token.');
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce,
      });
      if (error || !data.session) throw error ?? new Error('No session.');
      const fullName = [
        credential.fullName?.givenName,
        credential.fullName?.middleName,
        credential.fullName?.familyName,
      ].filter(Boolean).join(' ').trim();
      // Apple supplies the name only on first authorization. Keep an existing
      // metadata name, and don't modify the Apollo profile until the user confirms it.
      if (fullName && !data.user?.user_metadata?.full_name) {
        try {
          await supabase.auth.updateUser({ data: { full_name: fullName } });
        } catch {
          // Sign-in succeeded; onboarding still permits manual name entry.
        }
      }
    } catch (error) {
      if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 'ERR_REQUEST_CANCELED')) {
        onError('Apple sign-in could not finish. Please try again.');
      }
    } finally {
      busy.current = false;
      onBusy(false);
    }
  }

  if (!available) return null;
  return (
    <View pointerEvents={disabled ? 'none' : 'auto'} style={{ opacity: disabled ? 0.6 : 1 }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={resolvedAppearance === 'dark'
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={12}
        style={{ width: '100%', height: 50 }}
        onPress={() => void signIn()}
      />
    </View>
  );
}
