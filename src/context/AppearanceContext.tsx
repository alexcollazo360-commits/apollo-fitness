import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';

import {
  type AppearancePreference,
  colorPalettes,
  resolveAppearance,
  type ResolvedAppearance,
  type ThemeColors,
} from '../constants/theme';

const STORAGE_KEY = 'apollo-ultra:appearance-preference';

type AppearanceContextValue = {
  preference: AppearancePreference;
  resolvedAppearance: ResolvedAppearance;
  colors: ThemeColors;
  loading: boolean;
  setPreference: (value: AppearancePreference) => Promise<void>;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const systemAppearance = useColorScheme();
  const [preference, updatePreference] =
    useState<AppearancePreference>('system');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadPreference() {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (
          active &&
          (stored === 'light' || stored === 'dark' || stored === 'system')
        ) {
          updatePreference(stored);
        }
      } catch (error) {
        console.warn('Could not load appearance preference:', error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPreference();
    return () => {
      active = false;
    };
  }, []);

  async function setPreference(value: AppearancePreference) {
    updatePreference(value);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      console.warn('Could not save appearance preference:', error);
    }
  }

  const resolvedAppearance = resolveAppearance(
    preference,
    systemAppearance === 'light' || systemAppearance === 'dark'
      ? systemAppearance
      : null
  );

  const value = useMemo<AppearanceContextValue>(
    () => ({
      preference,
      resolvedAppearance,
      colors: colorPalettes[resolvedAppearance],
      loading,
      setPreference,
    }),
    [preference, resolvedAppearance, loading]
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) {
    throw new Error('useAppearance must be used within AppearanceProvider');
  }
  return context;
}
