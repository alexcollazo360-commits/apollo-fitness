import { Stack } from 'expo-router';
import { useProfile } from '../../context/ProfileContext';

export default function OnboardingLayout() {
  const { session, profile, ageBand } = useProfile();
  const ready = ageBand === 'adult' && !!session && profile?.id === session.user.id && !profile?.onboardingCompleted;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={ready}>
      <Stack.Screen name="goal" />
      <Stack.Screen name="activity" />
      <Stack.Screen name="targets" />
    </Stack.Protected>
  </Stack>;
}
