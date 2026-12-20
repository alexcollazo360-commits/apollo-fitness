import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';

export const TUTORIAL_STEPS = [
  'home', 'food', 'add', 'workout', 'profile', 'progress', 'overview', 'finish',
] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

type TutorialContextValue = {
  step: TutorialStep | null;
  start: () => void;
  advance: (expected: TutorialStep) => void;
  dismiss: () => void;
};

const TutorialContext = createContext<TutorialContextValue | undefined>(undefined);
const storageKey = (userId: string) => `apollo-ultra:tour:v1:${userId}`;
// In-memory fallback for this launch if local storage is temporarily unavailable.
const pending = new Set<string>();

export async function queueTutorial(userId: string) {
  pending.add(userId);
  try {
    await AsyncStorage.setItem(storageKey(userId), 'pending');
  } catch {
    // The tutorial must never block account creation.
  }
}

export function TutorialProvider({ userId, children }: PropsWithChildren<{ userId: string }>) {
  const [step, setStep] = useState<TutorialStep | null>(null);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    const initialRevision = revision.current;
    void (async () => {
      let shouldShow = pending.has(userId);
      try {
        shouldShow = shouldShow || await AsyncStorage.getItem(storageKey(userId)) === 'pending';
      } catch {
        // Use the in-memory fallback.
      }
      if (active && revision.current === initialRevision && shouldShow) setStep('home');
    })();
    return () => { active = false; };
  }, [userId]);

  const start = useCallback(() => {
    revision.current += 1;
    setStep('home');
  }, []);

  const advance = useCallback((expected: TutorialStep) => {
    setStep((current) => {
      if (current !== expected) return current;
      const next = TUTORIAL_STEPS[TUTORIAL_STEPS.indexOf(expected) + 1];
      return next ?? current;
    });
  }, []);

  const dismiss = useCallback(() => {
    revision.current += 1;
    setStep(null);
    pending.delete(userId);
    void AsyncStorage.setItem(storageKey(userId), 'dismissed').catch(() => {
      // On a storage failure the tour may reappear on a future launch.
    });
  }, [userId]);

  return (
    <TutorialContext.Provider value={{ step, start, advance, dismiss }}>
      {children}
    </TutorialContext.Provider>
  );
}

export function useTutorial() {
  const value = useContext(TutorialContext);
  if (!value) throw new Error('useTutorial must be used inside TutorialProvider');
  return value;
}
