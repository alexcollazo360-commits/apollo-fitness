begin;
-- Private, optional performance goals for adult accounts. No changes to
-- existing workout, nutrition, or age-eligibility policies.
create table if not exists public.apollo_performance_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lift_weight','lift_reps','run_distance','run_time','run_pace','weekly_workouts','weekly_minutes')),
  exercise_name text,
  target_value numeric not null check (target_value > 0 and target_value <= 100000000),
  target_distance_meters numeric,
  distance_unit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (case when kind in ('lift_weight','lift_reps') then
    exercise_name is not null and char_length(btrim(exercise_name)) between 1 and 120
    else exercise_name is null end),
  check (case when kind = 'run_time' then
    target_distance_meters is not null and target_distance_meters > 0 and target_distance_meters <= 100000000
    else target_distance_meters is null end),
  check (case when kind in ('run_distance','run_time') then distance_unit is not null and distance_unit in ('mi','km')
    else distance_unit is null end),
  check (kind not in ('lift_reps','run_time','run_pace','weekly_workouts') or target_value = trunc(target_value))
);
create index if not exists apollo_performance_targets_user_idx on public.apollo_performance_targets(user_id);
alter table public.apollo_performance_targets enable row level security;
revoke all on public.apollo_performance_targets from public, anon, authenticated;
grant select, insert, update, delete on public.apollo_performance_targets to authenticated;
drop policy if exists "Apollo performance owner" on public.apollo_performance_targets;
create policy "Apollo performance owner" on public.apollo_performance_targets for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
drop policy if exists "Apollo performance adult eligibility" on public.apollo_performance_targets;
create policy "Apollo performance adult eligibility" on public.apollo_performance_targets as restrictive for all to public
using ((select public.apollo_age_band()) = 'adult')
with check ((select public.apollo_age_band()) = 'adult');

-- An invoker-only aggregate; the caller's existing workout and run RLS remains
-- enforced. No caller-supplied user ID. All-time metrics use completed logs only.
create or replace function public.apollo_performance_target_progress(p_week_start date)
returns table (
  id uuid, kind text, exercise_name text, target_value numeric,
  target_distance_meters numeric, distance_unit text, actual_value numeric,
  updated_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  with own_workouts as (
    select w.id, w.workout_date::date as day, w.started_at, w.completed_at
    from public.workouts w
    where w.user_id = (select auth.uid()) and w.completed_at is not null
      and w.completed_at <= now()
  ), own_cardio as (
    select r.run_date::date as day, r.duration_seconds::numeric as duration,
      r.distance_meters::numeric as distance, coalesce(r.activity_type::text,'run') as activity_type
    from public.run_entries r
    where r.user_id = (select auth.uid()) and r.completed_at is not null
      and r.completed_at <= now()
  ), strength_best as (
    select lower(btrim(e.exercise_name)) as name,
      max(s.weight::numeric) filter (where s.weight > 0) as best_weight,
      max(s.reps::numeric) filter (where s.reps > 0) as best_reps
    from own_workouts w join public.workout_exercises e on e.workout_id = w.id
    join public.workout_sets s on s.workout_exercise_id = e.id
    where s.completed is true and s.reps > 0
    group by lower(btrim(e.exercise_name))
  ), week_stats as (
    select count(*)::numeric as sessions, coalesce(sum(a.seconds), 0)::numeric / 60 as minutes
    from (
      select case when w.started_at is not null and w.completed_at >= w.started_at
          then extract(epoch from (w.completed_at - w.started_at))::numeric else 0::numeric end as seconds
      from own_workouts w where w.day >= p_week_start and w.day < p_week_start + 7
      union all
      select greatest(0, coalesce(c.duration,0)) from own_cardio c
      where c.day >= p_week_start and c.day < p_week_start + 7
    ) a
  )
  select t.id, t.kind, t.exercise_name, t.target_value, t.target_distance_meters, t.distance_unit,
    case t.kind
      when 'lift_weight' then b.best_weight
      when 'lift_reps' then b.best_reps
      when 'run_distance' then (select max(c.distance) from own_cardio c where c.activity_type = 'run' and c.distance > 0 and c.duration > 0)
      when 'run_time' then (select min(c.duration) from own_cardio c where c.activity_type = 'run' and c.distance >= t.target_distance_meters and c.duration > 0)
      when 'run_pace' then (select min(c.duration * 1609.344 / nullif(c.distance,0)) from own_cardio c where c.activity_type = 'run' and c.distance > 0 and c.duration > 0)
      when 'weekly_workouts' then ws.sessions
      when 'weekly_minutes' then ws.minutes
    end as actual_value,
    t.updated_at
  from public.apollo_performance_targets t
  left join strength_best b on b.name = lower(btrim(t.exercise_name))
  cross join week_stats ws
  where t.user_id = (select auth.uid()) and (select public.apollo_age_band()) = 'adult'
  order by t.created_at, t.id;
$$;
revoke all on function public.apollo_performance_target_progress(date) from public, anon;
grant execute on function public.apollo_performance_target_progress(date) to authenticated;
commit;
