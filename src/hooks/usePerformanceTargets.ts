import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { loadPerformanceTargets } from '../lib/performanceTargetStore';
import { localTargetWeek, type PerformanceTarget } from '../lib/performanceTargets';

export function usePerformanceTargets(userId: string) {
  const [targets, setTargets] = useState<PerformanceTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const seq = useRef(0);
  const focused = useRef(false);
  const refresh = useCallback(async () => {
    const request = ++seq.current;
    setLoading(true); setError(false);
    try {
      const next = await loadPerformanceTargets(userId);
      if (focused.current && seq.current === request) setTargets(next);
    } catch {
      if (focused.current && seq.current === request) setError(true);
    } finally {
      if (focused.current && seq.current === request) setLoading(false);
    }
  }, [userId]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    let week = localTargetWeek();
    void refresh();
    const interval = setInterval(() => {
      const next = localTargetWeek();
      if (next !== week) { week = next; void refresh(); }
    }, 60000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') { week = localTargetWeek(); void refresh(); }
    });
    return () => { focused.current = false; seq.current++; clearInterval(interval); listener.remove(); };
  }, [refresh]));
  return { targets, loading, error, refresh };
}
