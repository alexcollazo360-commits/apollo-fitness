import { Stack } from 'expo-router';
import { OnboardingDraftProvider } from '../../context/OnboardingDraftContext';
import { useProfile } from '../../context/ProfileContext';

export default function OnboardingLayout() {
  const { session } = useProfile();
  return <OnboardingDraftProvider key={session?.user.id ?? 'guest'}><Stack screenOptions={{ headerShown: false }} /></OnboardingDraftProvider>;
}
