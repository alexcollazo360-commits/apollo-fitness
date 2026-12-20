import type { Session } from '@supabase/supabase-js';
import { type PropsWithChildren, createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { AgeBand } from '../lib/ageEligibility';
import { LEGAL_VERSION } from '../lib/legalContent';
import { supabase } from '../lib/supabase';

export type UserProfile = {
  id: string;
  displayName: string | null;
  dailyCalorieTarget: number;
  proteinTarget: number;
  carbTarget: number;
  fatTarget: number;
  currentWeight: number | null;
  goalWeight: number | null;
  heightInches: number | null;
  activityLevel: string | null;
  fitnessGoal: string | null;
  onboardingCompleted: boolean;
};
type NutritionTargets = { dailyCalorieTarget: number; proteinTarget: number; carbTarget: number; fatTarget: number };
type PersonalInfo = { displayName: string | null; currentWeight?: number | null; heightInches: number | null };
type FitnessGoals = { goalWeight: number | null; activityLevel: string | null; fitnessGoal: string | null };
type OnboardingInfo = NutritionTargets & FitnessGoals & Required<PersonalInfo>;
type ProfileContextType = {
  profile: UserProfile | null;
  ageBand: AgeBand | null;
  confirmAge: (birthDate: string) => Promise<boolean>;
  session: Session | null;
  loading: boolean;
  suggestedDisplayName: string;
  refreshProfile: () => Promise<void>;
  updateNutritionTargets: (targets: NutritionTargets) => Promise<boolean>;
  updatePersonalInfo: (personalInfo: PersonalInfo) => Promise<boolean>;
  updateFitnessGoals: (goals: FitnessGoals) => Promise<boolean>;
  completeOnboarding: () => Promise<boolean>;
  saveOnboarding: (info: OnboardingInfo) => Promise<boolean>;
};
const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

function mapProfile(row: any): UserProfile {
  const nullableNumber = (value: unknown) => value == null ? null : Number(value);
  return {
    id: row.id,
    displayName: row.display_name ?? null,
    dailyCalorieTarget: Number(row.daily_calorie_target),
    proteinTarget: Number(row.protein_target),
    carbTarget: Number(row.carb_target),
    fatTarget: Number(row.fat_target),
    currentWeight: nullableNumber(row.current_weight),
    goalWeight: nullableNumber(row.goal_weight),
    heightInches: nullableNumber(row.height_inches),
    activityLevel: row.activity_level ?? null,
    fitnessGoal: row.fitness_goal ?? null,
    onboardingCompleted: Boolean(row.onboarding_completed),
  };
}

function nutritionFields(targets: NutritionTargets) {
  return { daily_calorie_target: targets.dailyCalorieTarget, protein_target: targets.proteinTarget, carb_target: targets.carbTarget, fat_target: targets.fatTarget };
}
function personalFields(info: PersonalInfo) {
  return { display_name: info.displayName, height_inches: info.heightInches,
    ...(info.currentWeight !== undefined ? { current_weight: info.currentWeight } : {}) };
}
function goalFields(goals: FitnessGoals) {
  return { goal_weight: goals.goalWeight, activity_level: goals.activityLevel, fitness_goal: goals.fitnessGoal };
}

export function ProfileProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);
  const [loading, setLoading] = useState(true);
  const account = useRef<{ id: string | null | undefined; epoch: number }>({ id: undefined, epoch: 0 });
  const sequence = useRef(0);

  function isCurrent(id: string, epoch: number) {
    return account.current.id === id && account.current.epoch === epoch;
  }

  async function loadProfileForUser(id: string, epoch: number) {
    if (!isCurrent(id, epoch)) return;
    const request = ++sequence.current;
    try {
      const ageResult = await supabase.rpc('apollo_age_band');
      if (ageResult.error) throw ageResult.error;
      const band = ageResult.data;
      if (band !== 'adult' && band !== 'teen' && band !== 'unknown') throw new Error('Unexpected eligibility result');
      if (!isCurrent(id, epoch) || request !== sequence.current) return;
      setAgeBand(band);
      if (band !== 'adult') { setProfile(null); return; }
      let { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!isCurrent(id, epoch) || request !== sequence.current) return;
      if (!data) {
        const { error: insertError } = await supabase.from('profiles').insert({ id });
        // A database trigger or another client may already have created this row.
        if (insertError && insertError.code !== '23505') throw insertError;
        const result = await supabase.from('profiles').select('*').eq('id', id).single();
        if (result.error) throw result.error;
        data = result.data;
      }
      if (isCurrent(id, epoch) && request === sequence.current && data) setProfile(mapProfile(data));
    } catch (error) {
      console.error('Unable to load Apollo profile:', error);
    } finally {
      if (isCurrent(id, epoch) && request === sequence.current) setLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    let authEventSeen = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function acceptSession(nextSession: Session | null) {
      if (!mounted) return;
      setSession(nextSession);
      const id = nextSession?.user.id ?? null;
      if (account.current.id === id) return; // Token refresh and metadata changes don't reset the app.
      if (timer !== undefined) clearTimeout(timer);
      const epoch = account.current.epoch + 1;
      account.current = { id, epoch };
      ++sequence.current;
      setProfile(null);
      setAgeBand(null);
      setLoading(id !== null);
      if (id) timer = setTimeout(() => { void loadProfileForUser(id, epoch); }, 0);
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventSeen = true;
      acceptSession(nextSession);
    });
    void supabase.auth.getSession().then(({ data: { session: initialSession }, error }) => {
      if (mounted && !authEventSeen) acceptSession(error ? null : initialSession);
    }, () => { if (mounted && !authEventSeen) acceptSession(null); });
    return () => {
      mounted = false;
      if (timer !== undefined) clearTimeout(timer);
      subscription.unsubscribe();
      account.current = { id: undefined, epoch: account.current.epoch + 1 };
      ++sequence.current;
    };
  }, []);

  async function refreshProfile() {
    const { id, epoch } = account.current;
    if (!id) return;
    setLoading(true);
    await loadProfileForUser(id, epoch);
  }

  async function confirmAge(birthDate: string): Promise<boolean> {
    const { id, epoch } = account.current;
    if (!id) return false;
    const { data, error } = await supabase.rpc('apollo_confirm_age', { p_birth_date: birthDate, p_legal_version: LEGAL_VERSION });
    if (error || !isCurrent(id, epoch) || (data !== 'adult' && data !== 'teen')) return false;
    await loadProfileForUser(id, epoch);
    return isCurrent(id, epoch);
  }
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && ageBand === 'teen') void refreshProfile();
    });
    return () => listener.remove();
  }, [ageBand]);

  async function updateProfile(fields: Record<string, unknown>, onlyIncomplete = false): Promise<boolean> {
    const { id, epoch } = account.current;
    if (!id || profile?.id !== id) return false;
    try {
      const { data: { session: verifiedSession }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || verifiedSession?.user.id !== id || !isCurrent(id, epoch)) return false;
      let query = supabase.from('profiles').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', id);
      if (onlyIncomplete) query = query.or('onboarding_completed.eq.false,onboarding_completed.is.null');
      const { data, error } = await query.select('*').single();
      if (error || !data) throw error ?? new Error('Profile was not returned.');
      if (!isCurrent(id, epoch)) return false;
      ++sequence.current;
      setProfile(mapProfile(data));
      setLoading(false);
      return true;
    } catch (error) {
      console.error('Unable to update Apollo profile:', error);
      return false;
    }
  }

  const metadata = session?.user.user_metadata;
  const nameOption = [metadata?.full_name, metadata?.name, metadata?.given_name]
    .find((value) => typeof value === 'string' && value.trim());
  const suggestedDisplayName = typeof nameOption === 'string' ? nameOption.trim() : '';

  return (
    <ProfileContext.Provider value={{
      profile,
      ageBand,
      confirmAge,
      session,
      loading,
      suggestedDisplayName,
      refreshProfile,
      updateNutritionTargets: (targets) => updateProfile(nutritionFields(targets)),
      updatePersonalInfo: (info) => updateProfile(personalFields(info)),
      updateFitnessGoals: (goals) => updateProfile(goalFields(goals)),
      completeOnboarding: () => updateProfile({ onboarding_completed: true }),
      saveOnboarding: (info) => updateProfile({
        ...nutritionFields(info), ...personalFields(info), ...goalFields(info), onboarding_completed: true,
      }, true),
    }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('useProfile must be used inside ProfileProvider');
  return context;
}
