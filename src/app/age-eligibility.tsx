import { Redirect } from 'expo-router';

// Retain the legacy path for old links. Eligibility is now handled in the
// first onboarding screen, with server-confirmed age still required.
export default function AgeEligibilityScreen() {
  return <Redirect href="/onboarding" />;
}
