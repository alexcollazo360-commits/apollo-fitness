import {
  type PropsWithChildren,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { supabase } from '../lib/supabase';

export type RunRoutePoint = {
  latitude: number;
  longitude: number;
  timestamp?: number;
};

export type RunMode = 'indoor' | 'outdoor';
export type CardioActivity = 'run' | 'cycling';

export type RunEntry = {
  activityType: CardioActivity;
  runMode: RunMode;
  id: string;
  runDate: string;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  distanceMeters: number;
  averagePaceSecondsPerMile: number | null;
  caloriesBurned: number;
  routePoints: RunRoutePoint[];
};

export type SaveRunInput = {
  activityType?: CardioActivity;
  runMode?: RunMode;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  distanceMeters: number;
  averagePaceSecondsPerMile: number | null;
  caloriesBurned: number;
  routePoints: RunRoutePoint[];
};

type RunContextType = {
  runHistory: RunEntry[];
  historyLoading: boolean;
  savingRun: boolean;
  saveRun: (run: SaveRunInput) => Promise<RunEntry | null>;
  loadRunHistory: () => Promise<boolean>;
  deleteRun: (runId: string) => Promise<boolean>;
};

const RunContext = createContext<RunContextType | undefined>(undefined);
const RUN_FIELDS = 'id, run_date, started_at, completed_at, duration_seconds, distance_meters, average_pace_seconds_per_mile, calories_burned, route_points, run_mode, activity_type';

function getLocalDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function normalizeRoutePoints(value: unknown): RunRoutePoint[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((point) => {
    if (typeof point !== 'object' || point === null) return [];
    const candidate = point as { latitude?: unknown; longitude?: unknown; timestamp?: unknown };
    if (typeof candidate.latitude !== 'number' || typeof candidate.longitude !== 'number') return [];
    return [{
      latitude: candidate.latitude,
      longitude: candidate.longitude,
      timestamp: typeof candidate.timestamp === 'number' ? candidate.timestamp : undefined,
    }];
  });
}

function mapRunEntry(data: any): RunEntry {
  return {
    id: data.id,
    activityType: data.activity_type === 'cycling' ? 'cycling' : 'run',
    runMode: data.run_mode === 'indoor' ? 'indoor' : 'outdoor',
    runDate: data.run_date,
    startedAt: data.started_at,
    completedAt: data.completed_at,
    durationSeconds: Number(data.duration_seconds) || 0,
    distanceMeters: Number(data.distance_meters) || 0,
    averagePaceSecondsPerMile: data.average_pace_seconds_per_mile === null
      ? null : Number(data.average_pace_seconds_per_mile),
    caloriesBurned: Number(data.calories_burned) || 0,
    routePoints: normalizeRoutePoints(data.route_points),
  };
}

export function RunProvider({ children }: PropsWithChildren) {
  const [runHistory, setRunHistory] = useState<RunEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [savingRun, setSavingRun] = useState(false);
  const account = useRef<{ id: string | null | undefined; epoch: number }>({ id: undefined, epoch: 0 });
  const readSequence = useRef(0);
  const writeLock = useRef<object | null>(null);

  function isCurrent(id: string, epoch: number) {
    return account.current.id === id && account.current.epoch === epoch;
  }

  async function loadForUser(id: string, epoch: number, showLoading = true): Promise<boolean> {
    if (!isCurrent(id, epoch)) return false;
    const sequence = ++readSequence.current;
    if (showLoading) setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('run_entries')
        .select(RUN_FIELDS)
        .eq('user_id', id)
        .not('completed_at', 'is', null)
        .order('completed_at', { ascending: false });

      if (!isCurrent(id, epoch) || sequence !== readSequence.current) return false;
      if (error) throw error;
      setRunHistory((data ?? []).map(mapRunEntry));
      return true;
    } catch (error) {
      // A failed refresh should not remove previously loaded history.
      console.error('Error loading run history:', error);
      return false;
    } finally {
      if (isCurrent(id, epoch) && sequence === readSequence.current) setHistoryLoading(false);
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
      setRunHistory([]);
      setSavingRun(false);
      setHistoryLoading(id !== null);
      if (id) {
        pendingLoad = setTimeout(() => { void loadForUser(id, epoch); }, 0);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true;
      switchAccount(session?.user?.id ?? null);
    });

    void supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!mounted || authEventSeen) return;
      if (error) console.error('Unable to load run session:', error);
      switchAccount(error ? null : session?.user?.id ?? null);
    }, (error) => {
      if (!mounted || authEventSeen) return;
      console.error('Unable to load run session:', error);
      switchAccount(null);
    });

    return () => {
      mounted = false;
      if (pendingLoad !== undefined) clearTimeout(pendingLoad);
      subscription.unsubscribe();
      account.current = { id: undefined, epoch: account.current.epoch + 1 };
      ++readSequence.current;
      writeLock.current = null;
    };
  }, []);

  async function loadRunHistory(): Promise<boolean> {
    const { id, epoch } = account.current;
    return id ? loadForUser(id, epoch) : false;
  }

  async function saveRun(run: SaveRunInput): Promise<RunEntry | null> {
    const { id, epoch } = account.current;
    if (!id || writeLock.current) return null;
    const lock = {};
    writeLock.current = lock;
    setSavingRun(true);

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || session?.user?.id !== id || !isCurrent(id, epoch)) return null;
      const { data, error } = await supabase
        .from('run_entries')
        .insert({
          user_id: id,
          run_date: getLocalDateString(),
          started_at: run.startedAt,
          completed_at: run.completedAt,
          duration_seconds: Math.max(0, Math.round(run.durationSeconds)),
          distance_meters: Math.max(0, run.distanceMeters),
          average_pace_seconds_per_mile: run.averagePaceSecondsPerMile,
          calories_burned: Math.max(0, Math.round(run.caloriesBurned)),
          activity_type: run.activityType ?? 'run',
          run_mode: run.runMode ?? 'outdoor',
          route_points: run.runMode === 'indoor' ? [] : run.routePoints,
        })
        .select()
        .single();

      if (error || !data) throw error ?? new Error('Run was not returned.');
      const savedRun = mapRunEntry(data);
      if (!isCurrent(id, epoch)) return null;
      ++readSequence.current;
      setRunHistory((current) => [savedRun, ...current.filter((item) => item.id !== savedRun.id)]);
      await loadForUser(id, epoch, false);
      return savedRun;
    } catch (error) {
      console.error('Error saving run:', error);
      return null;
    } finally {
      if (writeLock.current === lock) {
        writeLock.current = null;
        setSavingRun(false);
      }
    }
  }

  async function deleteRun(runId: string): Promise<boolean> {
    const { id, epoch } = account.current;
    if (!id || writeLock.current) return false;
    const lock = {};
    writeLock.current = lock;
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || session?.user?.id !== id || !isCurrent(id, epoch)) return false;
      const { data, error } = await supabase
        .from('run_entries')
        .delete()
        .eq('id', runId)
        .eq('user_id', id)
        .select('id')
        .single();
      if (error || !data) throw error ?? new Error('Run was not found.');
      if (!isCurrent(id, epoch)) return false;
      ++readSequence.current;
      setRunHistory((current) => current.filter((run) => run.id !== runId));
      await loadForUser(id, epoch, false);
      return true;
    } catch (error) {
      console.error('Error deleting run:', error);
      return false;
    } finally {
      if (writeLock.current === lock) writeLock.current = null;
    }
  }

  return (
    <RunContext.Provider value={{ runHistory, historyLoading, savingRun, saveRun, loadRunHistory, deleteRun }}>
      {children}
    </RunContext.Provider>
  );
}

export function useRun() {
  const context = useContext(RunContext);
  if (!context) throw new Error('useRun must be used inside RunProvider');
  return context;
}
