import {
  type PropsWithChildren,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { supabase } from '../lib/supabase';
import { useProfile } from './ProfileContext';

export type WeightEntry = {
  id: string;
  weight: number;
  loggedDate: string;
  createdAt: string;
};

type ProgressContextType = {
  weightEntries: WeightEntry[];
  loading: boolean;
  currentWeight: number | null;
  startingWeight: number | null;
  refreshWeightEntries: () => Promise<void>;
  addWeightEntry: (weight: number, loggedDate?: string) => Promise<void>;
  updateWeightEntry: (entryId: string, weight: number, loggedDate: string) => Promise<void>;
  deleteWeightEntry: (entryId: string) => Promise<void>;
};

const ProgressContext = createContext<ProgressContextType | undefined>(undefined);
const WEIGHT_FIELDS = 'id, weight, logged_date, created_at';

type WeightRow = {
  id: string;
  weight: number | string;
  logged_date: string;
  created_at: string;
};

function getLocalDateString(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function validateWeight(weight: number, loggedDate: string) {
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new Error('Enter a valid weight greater than zero.');
  }

  const date = new Date(`${loggedDate}T00:00:00`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(loggedDate) ||
    Number.isNaN(date.getTime()) ||
    getLocalDateString(date) !== loggedDate ||
    loggedDate > getLocalDateString(new Date())
  ) {
    throw new Error('Enter a valid date that is not in the future.');
  }
}

function formatWeightEntry(row: WeightRow): WeightEntry {
  return {
    id: row.id,
    weight: Number(row.weight),
    loggedDate: row.logged_date,
    createdAt: row.created_at,
  };
}

function sortEntries(entries: WeightEntry[]) {
  return [...entries].sort((a, b) =>
    b.loggedDate.localeCompare(a.loggedDate) ||
    (Date.parse(b.createdAt) - Date.parse(a.createdAt)) ||
    b.id.localeCompare(a.id)
  );
}

export function getWeightGoalProgress(
  startingWeight: number | null,
  currentWeight: number | null,
  goalWeight: number | null
) {
  if (startingWeight === null || currentWeight === null || goalWeight === null) {
    return 0;
  }

  const distance = goalWeight - startingWeight;
  if (distance === 0) {
    return Math.abs(currentWeight - goalWeight) < 0.1 ? 100 : 0;
  }

  return Math.max(0, Math.min(100, ((currentWeight - startingWeight) / distance) * 100));
}

export function ProgressProvider({ children }: PropsWithChildren) {
  const { profile } = useProfile();
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  // An account epoch prevents a delayed read or write from updating another account.
  const account = useRef<{ id: string | null | undefined; epoch: number }>({
    id: undefined,
    epoch: 0,
  });
  const readSequence = useRef(0);
  const writeLock = useRef<object | null>(null);

  function isCurrentAccount(id: string, epoch: number) {
    return account.current.id === id && account.current.epoch === epoch;
  }

  async function loadWeightEntriesForUser(id: string, epoch: number, showLoading = true) {
    if (!isCurrentAccount(id, epoch)) return;

    const sequence = ++readSequence.current;
    if (showLoading) setLoading(true);

    try {
      const { data, error } = await supabase
        .from('weight_entries')
        .select(WEIGHT_FIELDS)
        .eq('user_id', id)
        .order('logged_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });

      if (!isCurrentAccount(id, epoch) || sequence !== readSequence.current) return;

      if (error) throw error;
      setWeightEntries(sortEntries((data ?? []).map(formatWeightEntry)));
    } catch (error) {
      // Keep the last confirmed history if refreshing fails.
      console.error('Error loading weight entries:', error);
    } finally {
      if (isCurrentAccount(id, epoch) && sequence === readSequence.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    let mounted = true;
    let authEventSeen = false;
    let pendingLoad: ReturnType<typeof setTimeout> | undefined;

    function switchAccount(id: string | null) {
      if (!mounted || account.current.id === id) return;
      if (pendingLoad !== undefined) clearTimeout(pendingLoad);

      const epoch = account.current.epoch + 1;
      account.current = { id, epoch };
      ++readSequence.current;
      writeLock.current = null;
      setUserId(id);
      setWeightEntries([]);
      setLoading(id !== null);

      if (id !== null) {
        // Do not run a Supabase query inside the auth callback.
        pendingLoad = setTimeout(() => {
          void loadWeightEntriesForUser(id, epoch);
        }, 0);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true;
      switchAccount(session?.user?.id ?? null);
    });

    void supabase.auth.getSession().then(
      ({ data: { session }, error }) => {
        if (!mounted || authEventSeen) return;
        if (error) console.error('Error getting session for progress:', error);
        switchAccount(error ? null : session?.user?.id ?? null);
      },
      (error) => {
        if (!mounted || authEventSeen) return;
        console.error('Error getting session for progress:', error);
        switchAccount(null);
      }
    );

    return () => {
      mounted = false;
      if (pendingLoad !== undefined) clearTimeout(pendingLoad);
      subscription.unsubscribe();
      account.current = { id: undefined, epoch: account.current.epoch + 1 };
      ++readSequence.current;
      writeLock.current = null;
    };
  }, []);

  async function refreshWeightEntries() {
    const { id, epoch } = account.current;
    if (id) await loadWeightEntriesForUser(id, epoch);
  }

  async function runWeightMutation(
    mutate: (id: string) => Promise<(entries: WeightEntry[]) => WeightEntry[]>
  ) {
    const { id, epoch } = account.current;
    if (!id || writeLock.current) {
      throw new Error('Weight logging is not ready. Please try again.');
    }

    const lock = {};
    writeLock.current = lock;

    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || session?.user?.id !== id || !isCurrentAccount(id, epoch)) {
        throw error ?? new Error('Please sign in again to log weight.');
      }

      const updateEntries = await mutate(id);
      if (!isCurrentAccount(id, epoch)) return;

      // Cancel stale reads and apply the server-confirmed change immediately.
      ++readSequence.current;
      setWeightEntries((entries) => sortEntries(updateEntries(entries)));

      // A failed refresh must not make a confirmed write look unsuccessful.
      await loadWeightEntriesForUser(id, epoch, false);
    } catch (error) {
      console.error('Error changing weight entry:', error);
      throw error;
    } finally {
      if (writeLock.current === lock) writeLock.current = null;
    }
  }

  async function addWeightEntry(
    weight: number,
    loggedDate = getLocalDateString(new Date())
  ) {
    validateWeight(weight, loggedDate);
    await runWeightMutation(async (id) => {
      const { data, error } = await supabase
        .from('weight_entries')
        .insert({ user_id: id, weight, logged_date: loggedDate })
        .select(WEIGHT_FIELDS)
        .single();

      if (error || !data) throw error ?? new Error('Weight entry was not returned.');
      const entry = formatWeightEntry(data);
      return (entries) => [entry, ...entries.filter((item) => item.id !== entry.id)];
    });
  }

  async function updateWeightEntry(entryId: string, weight: number, loggedDate: string) {
    validateWeight(weight, loggedDate);
    await runWeightMutation(async (id) => {
      const { data, error } = await supabase
        .from('weight_entries')
        .update({ weight, logged_date: loggedDate })
        .eq('id', entryId)
        .eq('user_id', id)
        .select(WEIGHT_FIELDS)
        .single();

      if (error || !data) throw error ?? new Error('Weight entry was not found.');
      const entry = formatWeightEntry(data);
      return (entries) => [entry, ...entries.filter((item) => item.id !== entry.id)];
    });
  }

  async function deleteWeightEntry(entryId: string) {
    await runWeightMutation(async (id) => {
      const { data, error } = await supabase
        .from('weight_entries')
        .delete()
        .eq('id', entryId)
        .eq('user_id', id)
        .select('id')
        .single();

      if (error || !data) throw error ?? new Error('Weight entry was not found.');
      return (entries) => entries.filter((entry) => entry.id !== entryId);
    });
  }

  // profiles.current_weight is the original profile weight, not a second live log.
  const initialWeight = userId !== null && profile?.id === userId
    ? profile.currentWeight
    : null;
  const currentWeight = weightEntries[0]?.weight ?? initialWeight;
  const startingWeight = initialWeight ?? weightEntries[weightEntries.length - 1]?.weight ?? null;

  return (
    <ProgressContext.Provider value={{
      weightEntries,
      loading,
      currentWeight,
      startingWeight,
      refreshWeightEntries,
      addWeightEntry,
      updateWeightEntry,
      deleteWeightEntry,
    }}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress must be used inside ProgressProvider');
  return context;
}
