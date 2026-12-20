import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { listPlans } from '../lib/plannerStore';
import type { ScheduledPlan } from '../lib/planner';

export function usePlans(userId: string) {
  const [plans, setPlans] = useState<ScheduledPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const sequence = useRef(0);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; ++sequence.current; }; }, []);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError(false);
    try {
      const result = await listPlans(userId);
      if (mounted.current && request === sequence.current) setPlans(result);
    } catch {
      if (mounted.current && request === sequence.current) setError(true);
    } finally {
      if (mounted.current && request === sequence.current) setLoading(false);
    }
  }, [userId]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { ++sequence.current; listener.remove(); };
  }, [refresh]));
  return { plans, loading, error, refresh };
}
