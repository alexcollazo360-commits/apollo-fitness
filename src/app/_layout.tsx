import { type Href, Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppearanceProvider, useAppearance } from '../context/AppearanceContext';
import { ProfileProvider, useProfile } from '../context/ProfileContext';
import { FoodProvider } from '../context/FoodContext';
import { ProgressProvider } from '../context/ProgressContext';
import { RecipeProvider } from '../context/RecipeContext';
import { RunProvider } from '../context/RunContext';
import { WorkoutProvider } from '../context/WorkoutContext';
import { supabase } from '../lib/supabase';
import { OnboardingDraftProvider } from '../context/OnboardingDraftContext';
import ReminderLifecycle from '../components/ReminderLifecycle';

function AppNavigator() {
  const router = useRouter();
  const segments: readonly string[] = useSegments();
  const navigation = useRootNavigationState();
  const { colors, resolvedAppearance } = useAppearance();
  const { session, profile, ageBand, loading, refreshProfile } = useProfile();
  const signedIn = !!session?.user.id;
  const profileReady = signedIn && profile?.id === session?.user.id;
  const firstSegment: string | undefined = segments[0];
  const inAuth = firstSegment === 'auth';
  const inLegal = firstSegment === 'legal';
  const inRecovery = firstSegment === 'reset-password';
  const secondSegment: string | undefined = segments[1];
  const inDelete = firstSegment === 'profile' && secondSegment === 'delete-account';
  const inEligibility = firstSegment === 'age-eligibility';
  const inTeen = firstSegment === 'teen';
  const needsAge = signedIn && ageBand === 'unknown';
  const teen = signedIn && ageBand === 'teen';
  const adult = signedIn && ageBand === 'adult';
  const inOnboarding = firstSegment === 'onboarding';
  const inOnboardingFirst = inOnboarding && (!secondSegment || secondSegment === 'index');
  const atRoot = !firstSegment || firstSegment === 'index';
  const onboardingComplete = adult && profileReady && !!profile?.onboardingCompleted;
  const needsSetup = adult && profileReady && !onboardingComplete;

  useEffect(() => {
    if (!navigation?.key || loading || inLegal || inRecovery || (signedIn && inDelete)) return;
    if (!signedIn) {
      if (!inAuth) router.replace('/auth');
    } else if (needsAge) {
      if (!inOnboardingFirst) router.replace('/onboarding');
    } else if (teen) {
      if (inAuth || inOnboarding || inEligibility || atRoot || firstSegment === '(tabs)') router.replace('/teen' as Href);
    } else if (needsSetup) {
      if (!inOnboarding) router.replace('/onboarding');
    } else if (onboardingComplete && (inAuth || inOnboarding || inEligibility || inTeen || atRoot)) {
      router.replace('/(tabs)');
    }
  }, [navigation?.key, loading, signedIn, needsSetup, onboardingComplete, inAuth, inOnboarding, inOnboardingFirst, inLegal, inRecovery, inDelete, atRoot, router, needsAge, teen, inEligibility, inTeen, firstSegment]);

  const failed = signedIn && !loading && (ageBand === null || (adult && !profileReady));
  const changingRoute = !inLegal && !inRecovery && !(signedIn && inDelete) && (!signedIn ? !inAuth : needsAge ? !inOnboardingFirst : teen ? (inAuth || inOnboarding || inEligibility || atRoot || firstSegment === '(tabs)') : needsSetup ? !inOnboarding : onboardingComplete && (inAuth || inOnboarding || inEligibility || inTeen || atRoot));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={resolvedAppearance === 'dark' ? 'light' : 'dark'} />
      <OnboardingDraftProvider key={(session?.user.id ?? 'guest') + ':' + (onboardingComplete || teen ? 'complete' : 'setup')}>
      <RecipeProvider key={(session?.user.id ?? 'guest') + ':' + (ageBand ?? 'checking')}>
        <FoodProvider>
          <WorkoutProvider>
            <RunProvider>
              <ProgressProvider>
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="reset-password" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="legal/privacy" />
                  <Stack.Screen name="legal/terms" />
                  <Stack.Protected guard={!signedIn || loading}>
                    <Stack.Screen name="auth" />
                  </Stack.Protected>
                  <Stack.Protected guard={signedIn}>
                    <Stack.Screen name="profile/delete-account" />
                  </Stack.Protected>
                  <Stack.Protected guard={needsAge}>
                    <Stack.Screen name="age-eligibility" />
                  </Stack.Protected>
                  <Stack.Protected guard={teen}>
                    <Stack.Screen name="teen" />
                  </Stack.Protected>
                  <Stack.Protected guard={needsAge || needsSetup || (adult && !profileReady)}>
                    <Stack.Screen name="onboarding" />
                  </Stack.Protected>
                  <Stack.Protected guard={onboardingComplete}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="food/add" />
                    <Stack.Screen name="food/recipe" />
                    <Stack.Screen name="food/recipes" />
                    <Stack.Screen name="profile/nutrition" />
                    <Stack.Screen name="profile/edit" />
                    <Stack.Screen name="profile/goals" />
                    <Stack.Screen name="profile/progress-photos" />
                  </Stack.Protected>
                  <Stack.Protected guard={onboardingComplete || teen}>
                    <Stack.Screen name="profile/account" />
                    <Stack.Screen name="profile/notifications" />
                    <Stack.Screen name="workout/details" />
                    <Stack.Screen name="workout/start" />
                    <Stack.Screen name="workout/strength" />
                    <Stack.Screen name="workout/templates" />
                    <Stack.Screen name="workout/run" />
                    <Stack.Screen name="workout/cycling" />
                    <Stack.Screen name="planner" />
                    <Stack.Screen name="meal-journal" />
                  </Stack.Protected>
                </Stack>
              </ProgressProvider>
            </RunProvider>
          </WorkoutProvider>
        </FoodProvider>
      </RecipeProvider>
      </OnboardingDraftProvider>
      <ReminderLifecycle userId={(onboardingComplete || teen) ? session?.user.id ?? null : null} authLoading={loading} routeReady={!!navigation?.key && (onboardingComplete || teen) && !changingRoute && !inDelete && !inRecovery} />
      {!inLegal && !inRecovery && !(signedIn && inDelete) && (loading || failed || changingRoute) && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }]} accessibilityViewIsModal>
          {failed ? <>
            <Text style={{ color: colors.text, textAlign: 'center' }}>We could not load your profile.</Text>
            <Pressable onPress={() => void refreshProfile()}><Text style={{ color: colors.primary, fontWeight: '700' }}>Try again</Text></Pressable>
            <Pressable onPress={() => router.push('/profile/delete-account' as import('expo-router').Href)}><Text style={{ color: colors.danger }}>Delete account</Text></Pressable>
            <Pressable onPress={() => void supabase.auth.signOut()}><Text style={{ color: colors.textSecondary }}>Sign out</Text></Pressable>
          </> : <ActivityIndicator size="large" color={colors.primary} />}
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return <AppearanceProvider><ProfileProvider><AppNavigator /></ProfileProvider></AppearanceProvider>;
}
