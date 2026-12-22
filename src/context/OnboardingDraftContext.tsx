import { type PropsWithChildren, createContext, useContext, useState } from 'react';

type Draft = {
  displayName?: string;
  heightInches?: string;
  currentWeight?: string;
  fitnessGoal?: 'Lose Weight' | 'Maintain Weight' | 'Gain Muscle';
  goalWeight?: string;
  activityLevel?: 'Sedentary' | 'Lightly Active' | 'Moderately Active' | 'Very Active';
  calories?: string;
  // This is only a local navigation intent, never evidence of eligibility.
  advanceAfterAge?: boolean;
};
const Context = createContext<{ draft: Draft; updateDraft: (patch: Partial<Draft>) => void } | undefined>(undefined);
export function OnboardingDraftProvider({ children }: PropsWithChildren) {
  const [draft, setDraft] = useState<Draft>({});
  return <Context.Provider value={{ draft, updateDraft: (patch) => setDraft(previous => ({ ...previous, ...patch })) }}>{children}</Context.Provider>;
}
export function useOnboardingDraft() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing OnboardingDraftProvider');
  return value;
}
