import { requireOptionalNativeModule } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

type StepStatus = 'disconnected' | 'connected' | 'unsupported' | 'error';
const CONNECTED_KEY = '@apollo/steps/connected';
const DEFAULT_GOAL = 10000;
const GOAL_KEY = '@apollo/steps/daily-goal';
let sharedGoal = DEFAULT_GOAL;
let goalLoaded = false;
const goalListeners = new Set<(goal: number) => void>();
function notifyGoal(goal: number) {
  sharedGoal = goal;
  goalListeners.forEach(listener => listener(goal));
}
async function loadStepGoal() {
  if (goalLoaded) return sharedGoal;
  const stored = await AsyncStorage.getItem(GOAL_KEY);
  const parsed = stored === null ? DEFAULT_GOAL : Number(stored);
  const goal = Number.isInteger(parsed) && parsed >= 1000 && parsed <= 100000 ? parsed : DEFAULT_GOAL;
  goalLoaded = true;
  notifyGoal(goal);
  return goal;
}
export async function resetDailyStepPreferences() {
  await AsyncStorage.multiRemove([GOAL_KEY, CONNECTED_KEY]);
  goalLoaded = true;
  notifyGoal(DEFAULT_GOAL);
}

export async function saveDailyStepGoal(value: number) {
  if (!Number.isInteger(value) || value < 1000 || value > 100000) {
    throw new Error('Daily step goal must be a whole number between 1,000 and 100,000.');
  }
  await AsyncStorage.setItem(GOAL_KEY, String(value));
  goalLoaded = true;
  notifyGoal(value);
}
export function useDailyStepGoal() {
  const [goal, setGoal] = useState(sharedGoal);
  const [goalLoading, setGoalLoading] = useState(!goalLoaded);
  useEffect(() => {
    goalListeners.add(setGoal);
    void loadStepGoal().catch(() => {}).finally(() => setGoalLoading(false));
    return () => { goalListeners.delete(setGoal); };
  }, []);
  return { goal, goalLoading, setGoal: saveDailyStepGoal };
}

// Loaded only on native builds; web must not try to initialize a native module.
function healthModule(): typeof import('@appeeky/expo-healthkit') | null {
  if (Platform.OS === 'web') return null;
  try {
    if (!requireOptionalNativeModule('ExpoHealthKit')) return null;
    return require('@appeeky/expo-healthkit');
  }
  catch { return null; }
}

export function useDailySteps() {
  const { goal } = useDailyStepGoal();
  const [steps, setSteps] = useState<number | null>(null);
  const [history, setHistory] = useState<{ date: string; steps: number | null }[]>([]);
  const [status, setStatus] = useState<StepStatus>('disconnected');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);

  const refresh = useCallback(async () => {
    const health = healthModule();
    if (!health || !health.isAvailable()) {
      setStatus('unsupported'); setSteps(null); setHistory([]); return;
    }
    setLoading(true);
    try {
      const from = new Date(); from.setHours(0, 0, 0, 0);
      const result = await health.queryStatistics({
        type: health.QuantityType.stepCount,
        unit: health.Unit.count,
        from,
        to: new Date(),
        options: health.StatisticsOption.cumulativeSum,
      });
      const historyResults = await Promise.all(Array.from({ length: 7 }, async (_, index) => {
        const day = new Date();
        day.setHours(0, 0, 0, 0);
        day.setDate(day.getDate() - (6 - index));
        const end = new Date(day);
        end.setDate(end.getDate() + 1);
        const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
        try {
          const daily = await health.queryStatistics({
            type: health.QuantityType.stepCount,
            unit: health.Unit.count,
            from: day,
            to: index === 6 ? new Date() : end,
            options: health.StatisticsOption.cumulativeSum,
          });
          return { date, steps: typeof daily.sum === 'number' && Number.isFinite(daily.sum) ? Math.max(0, Math.round(daily.sum)) : null };
        } catch { return { date, steps: null }; }
      }));
      setHistory(historyResults);
      const value = result.sum;
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        // A missing sum may mean no records, or missing read authorization on iOS.
               setSteps(null);
        setStatus('error');
        setError('No step data was returned. Check your health app permissions and step sources.');
      } else {
        setSteps(Math.max(0, Math.round(value)));
        setStatus('connected');
        setError(null);
      }
    } catch (e) {
      setSteps(null); setHistory([]); setStatus('error');
      setError(e instanceof Error ? e.message : 'Unable to read health data.');
    } finally { setLoading(false); }
  }, []);

  const connect = useCallback(async () => {
    const health = healthModule();
    if (!health || !health.isAvailable()) {
      setStatus('unsupported'); return;
    }
    setLoading(true);
    try {
      await health.requestAuthorization({ toRead: [health.QuantityType.stepCount], toShare: [] });
      if (Platform.OS === 'android') {
        const granted = await health.getGrantedPermissions();
        if (!granted.includes('android.permission.health.READ_STEPS')) {
          setStatus('error'); setError('Step access was not granted in Health Connect.'); return;
        }
      }
      await AsyncStorage.setItem(CONNECTED_KEY, 'true');
      setEnabled(true);
      await refresh();
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Unable to connect to health data.');
    } finally { setLoading(false); }
  }, [refresh]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const health = healthModule();
      if (!health || !health.isAvailable()) { if (mounted) setStatus('unsupported'); return; }
      const saved = await AsyncStorage.getItem(CONNECTED_KEY).catch(() => null);
      if (mounted && saved === 'true') setEnabled(true);
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [enabled, refresh]);

  return { steps, history, goal, status, error, loading, connect, refresh };
}
