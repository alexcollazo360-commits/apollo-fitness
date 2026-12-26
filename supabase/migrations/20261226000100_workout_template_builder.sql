-- Additive and backward compatible. Existing templates/workouts retain their values.
begin;

-- Do not perform ownership-sensitive writes on unprotected tables.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'workout_templates' and c.relrowsecurity)
    or not exists (select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'workout_template_exercises' and c.relrowsecurity) then
    raise exception 'Workout template tables must have row-level security enabled';
  end if;
end $$;

alter table public.workout_template_exercises
  add column target_reps integer check (target_reps between 1 and 500),
  add column target_weight numeric check (target_weight between 0 and 2000),
  add column rest_seconds integer check (rest_seconds between 0 and 3600);

-- Planned targets stay separate from the actual measured sets.
alter table public.workout_exercises
  add column target_reps integer check (target_reps between 1 and 500),
  add column target_weight numeric check (target_weight between 0 and 2000),
  add column rest_seconds integer check (rest_seconds between 0 and 3600);

-- Security invoker: use the existing RLS policies and caller privileges.
-- Parent and child writes succeed or roll back together. Keep existing parent ID
-- on edits so scheduled_plans links are not lost.
create function public.apollo_save_workout_template(
  p_template_id uuid,
  p_name text,
  p_exercises jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_row jsonb;
  v_exercise_name text;
  v_order integer := 0;
  v_sets numeric;
  v_reps numeric;
  v_weight numeric;
  v_rest numeric;
  v_total integer := 0;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 100 then
    raise exception 'Invalid template name';
  end if;
  if jsonb_typeof(p_exercises) is distinct from 'array' then
    raise exception 'Invalid exercises';
  end if;
  if jsonb_array_length(p_exercises) not between 1 and 40 then
    raise exception 'A template requires 1 to 40 exercises';
  end if;

  -- Validate every entry before modifying existing data.
  for v_row in select value from jsonb_array_elements(p_exercises) loop
    if jsonb_typeof(v_row) is distinct from 'object' then raise exception 'Invalid exercise'; end if;
    if jsonb_typeof(v_row->'exercise_name') is distinct from 'string'
      or jsonb_typeof(v_row->'set_count') is distinct from 'number'
      or coalesce(jsonb_typeof(v_row->'target_reps'), 'missing') not in ('number', 'null')
      or coalesce(jsonb_typeof(v_row->'target_weight'), 'missing') not in ('number', 'null')
      or coalesce(jsonb_typeof(v_row->'rest_seconds'), 'missing') not in ('number', 'null') then
      raise exception 'Invalid exercise fields';
    end if;
    v_exercise_name := btrim(v_row->>'exercise_name');
    v_sets := (v_row->>'set_count')::numeric;
    v_reps := (v_row->>'target_reps')::numeric;
    v_weight := (v_row->>'target_weight')::numeric;
    v_rest := (v_row->>'rest_seconds')::numeric;
    if char_length(v_exercise_name) not between 1 and 120
      or v_sets not between 1 and 50 or trunc(v_sets) <> v_sets
      or (v_reps is not null and (v_reps not between 1 and 500 or trunc(v_reps) <> v_reps))
      or (v_weight is not null and v_weight not between 0 and 2000)
      or (v_rest is not null and (v_rest not between 0 and 3600 or trunc(v_rest) <> v_rest)) then
      raise exception 'Exercise values are outside allowed limits';
    end if;
    v_total := v_total + v_sets::integer;
    if v_total > 200 then raise exception 'Template has too many sets'; end if;
  end loop;

  if p_template_id is null then
    insert into public.workout_templates (user_id, name)
    values (v_user, btrim(p_name))
    returning id into v_id;
  else
    update public.workout_templates
    set name = btrim(p_name), updated_at = now()
    where id = p_template_id and user_id = v_user
    returning id into v_id;
    if v_id is null then raise exception 'Template not found or access denied'; end if;
    delete from public.workout_template_exercises where template_id = v_id;
    if exists (select 1 from public.workout_template_exercises where template_id = v_id) then
      raise exception 'Unable to replace existing exercises';
    end if;
  end if;
  if v_id is null then raise exception 'Unable to save template'; end if;

  for v_row in select value from jsonb_array_elements(p_exercises) loop
    insert into public.workout_template_exercises (
      template_id, exercise_name, exercise_order, set_count, target_reps, target_weight, rest_seconds
    ) values (
      v_id, btrim(v_row->>'exercise_name'), v_order, (v_row->>'set_count')::numeric::integer,
      (v_row->>'target_reps')::numeric::integer, (v_row->>'target_weight')::numeric, (v_row->>'rest_seconds')::numeric::integer
    );
    v_order := v_order + 1;
  end loop;
  return v_id;
end;
$$;

revoke all on function public.apollo_save_workout_template(uuid, text, jsonb) from public, anon;
grant execute on function public.apollo_save_workout_template(uuid, text, jsonb) to authenticated;

commit;
