import { useMemo } from 'react';

import { useRun, type RunEntry } from '../context/RunContext';
import { useWorkout, type WorkoutHistoryItem } from '../context/WorkoutContext';

export type CompletedActivity =
  | { kind: 'strength'; date: string; sortTime: number; workout: WorkoutHistoryItem }
  | { kind: 'run'; date: string; sortTime: number; run: RunEntry };

export function combineCompletedActivities(
  workouts: WorkoutHistoryItem[],
  runs: RunEntry[]
): CompletedActivity[] {
  const seen = new Set<string>();
  const activities: CompletedActivity[] = [];

  for (const workout of workouts) {
    const sortTime = Date.parse(workout.completedAt);
    const key = `strength:${workout.id}`;
    if (!workout.completedAt || !Number.isFinite(sortTime) || seen.has(key)) continue;
    seen.add(key);
    activities.push({ kind: 'strength', date: workout.workoutDate, sortTime, workout });
  }

  for (const run of runs) {
    const sortTime = Date.parse(run.completedAt);
    const key = `run:${run.id}`;
    if (!run.completedAt || !Number.isFinite(sortTime) || seen.has(key)) continue;
    seen.add(key);
    activities.push({ kind: 'run', date: run.runDate, sortTime, run });
  }

  return activities.sort((a, b) => b.sortTime - a.sortTime);
}

export function activityName(activity: CompletedActivity) {
  if (activity.kind === 'strength') return activity.workout.name;
  const environment = activity.run.runMode === 'indoor' ? 'Indoor' : 'Outdoor';
  return `${environment} ${activity.run.activityType === 'cycling' ? 'Cycling' : 'Run'}`;
}

export function activitySummary(activity: CompletedActivity) {
  if (activity.kind === 'strength') {
    const { exerciseCount, setCount } = activity.workout;
    return `${exerciseCount} exercises · ${setCount} sets`;
  }

  const { distanceMeters, durationSeconds } = activity.run;
  const totalSeconds = Math.max(0, Math.round(durationSeconds));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${(distanceMeters / 1609.344).toFixed(2)} mi · ${minutes}:${seconds}`;
}

export function useCompletedActivities() {
  const { workoutHistory, historyLoading: strengthLoading } = useWorkout();
  const { runHistory, historyLoading: runLoading } = useRun();

  const activities = useMemo(
    () => combineCompletedActivities(workoutHistory, runHistory),
    [workoutHistory, runHistory]
  );

  // Preserve the existing activity chart's workout-history input contract.
  // Runs contribute one session and zero strength exercises/sets.
  const chartWorkouts = useMemo<WorkoutHistoryItem[]>(
    () => activities.map((activity) => activity.kind === 'strength'
      ? activity.workout
      : {
          id: `run:${activity.run.id}`,
          name: activityName(activity),
          workoutDate: activity.date,
          startedAt: activity.run.startedAt,
          completedAt: activity.run.completedAt,
          exerciseCount: 0,
          setCount: 0,
        }),
    [activities]
  );

  const strengthWorkouts = useMemo(
    () => activities.flatMap((activity) => activity.kind === 'strength' ? [activity.workout] : []),
    [activities]
  );

  return {
    activities,
    chartWorkouts,
    strengthWorkouts,
    historyLoading: strengthLoading || runLoading,
  };
}
