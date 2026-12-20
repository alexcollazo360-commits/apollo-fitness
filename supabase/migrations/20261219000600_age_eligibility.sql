begin;

-- The exported schema has an auth signup trigger. Do not install an age
-- restriction that would break that trigger if it cannot bypass profile RLS.
do $$
begin
  if exists (
    select 1 from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    join pg_roles r on r.oid = p.proowner
    join pg_class c on c.oid = 'public.profiles'::regclass
    where t.tgrelid = 'auth.users'::regclass
      and t.tgname = 'on_auth_user_created'
      and not (p.prosecdef and
        (r.rolsuper or r.rolbypassrls or (p.proowner = c.relowner and not c.relforcerowsecurity)))
  ) then
    raise exception 'Review handle_new_user trigger privileges before enabling age restrictions';
  end if;
end $$;

-- Deploy with the matching app update. Unscreened legacy accounts will need
-- to confirm eligibility before accessing fitness records.
create table if not exists public.apollo_age_eligibility (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birth_date date not null,
  confirmed_at timestamptz not null default now(),
  legal_version text not null
);
alter table public.apollo_age_eligibility enable row level security;
revoke all on public.apollo_age_eligibility from public, anon, authenticated;

-- Only expose the caller's derived band, never the stored birth date.
create or replace function public.apollo_age_band()
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case
      when birth_date <= ((now() at time zone 'UTC')::date - interval '18 years')::date then 'adult'
      when birth_date <= ((now() at time zone 'UTC')::date - interval '16 years')::date then 'teen'
      else 'unknown' end
    from public.apollo_age_eligibility where user_id = (select auth.uid())
  ), 'unknown');
$$;
revoke all on function public.apollo_age_band() from public;
grant execute on function public.apollo_age_band() to authenticated, anon;

create or replace function public.apollo_confirm_age(p_birth_date date, p_legal_version text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'UTC')::date;
begin
  if v_user is null then raise exception 'Sign in first'; end if;
  if p_legal_version is distinct from '2026-12-19-age16' then
    raise exception 'Review the current terms first';
  end if;
  if p_birth_date is null or p_birth_date > (v_today - interval '16 years')::date or p_birth_date < (v_today - interval '120 years')::date then
    raise exception 'Age eligibility could not be confirmed';
  end if;
  -- A client cannot overwrite a prior declaration to unlock adult features.
  insert into public.apollo_age_eligibility(user_id,birth_date,legal_version)
  values(v_user,p_birth_date,p_legal_version) on conflict(user_id) do nothing;
  if not exists (select 1 from public.apollo_age_eligibility where user_id = v_user and birth_date = p_birth_date) then
    raise exception 'Eligibility already confirmed; contact support for corrections';
  end if;
  return (select case when birth_date <= (v_today - interval '18 years')::date then 'adult' else 'teen' end from public.apollo_age_eligibility where user_id = v_user);
end;
$$;
revoke all on function public.apollo_confirm_age(date,text) from public, anon;
grant execute on function public.apollo_confirm_age(date,text) to authenticated;

-- Preserve existing ownership policies; add restrictive policies (AND).
do $$
declare t text;
begin
  foreach t in array array['profiles','food_entries','favorite_foods','recipes','recipe_ingredients','weight_entries','curated_recipes','curated_recipe_ingredients'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists "Apollo adult eligibility" on public.%I', t);
    execute format('create policy "Apollo adult eligibility" on public.%I as restrictive for all to public using ((select public.apollo_age_band()) = ''adult'') with check ((select public.apollo_age_band()) = ''adult'')',t);
  end loop;
  foreach t in array array['workouts','workout_exercises','workout_sets','workout_templates','workout_template_exercises','scheduled_plans'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists "Apollo confirmed eligibility" on public.%I',t);
    execute format('create policy "Apollo confirmed eligibility" on public.%I as restrictive for all to public using ((select public.apollo_age_band()) in (''adult'',''teen'')) with check ((select public.apollo_age_band()) in (''adult'',''teen''))',t);
  end loop;
end $$;

-- Teen cardio uses manually entered distances, no location or calorie estimates.
alter table public.run_entries enable row level security;
drop policy if exists "Apollo age safe cardio" on public.run_entries;
create policy "Apollo age safe cardio" on public.run_entries as restrictive for all to public
using ((select public.apollo_age_band()) = 'adult' or
 ((select public.apollo_age_band()) = 'teen' and run_mode = 'indoor' and route_points = '[]'::jsonb and calories_burned = 0))
with check ((select public.apollo_age_band()) = 'adult' or
 ((select public.apollo_age_band()) = 'teen' and run_mode = 'indoor' and route_points = '[]'::jsonb and calories_burned = 0));

drop policy if exists "Apollo adult progress photos" on storage.objects;
create policy "Apollo adult progress photos" on storage.objects as restrictive for all to public
using (bucket_id <> 'apollo-progress-photos' or (select public.apollo_age_band()) = 'adult')
with check (bucket_id <> 'apollo-progress-photos' or (select public.apollo_age_band()) = 'adult');

-- Meal journal has no targets, quantities, energy or macro fields.
create table if not exists public.apollo_meal_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_date date not null default current_date,
  meal text not null check (meal in ('Breakfast','Lunch','Dinner','Snack')),
  description text not null check (char_length(btrim(description)) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.apollo_meal_journal enable row level security;
revoke all on public.apollo_meal_journal from public, anon;
grant select,insert,update,delete on public.apollo_meal_journal to authenticated;
create index if not exists apollo_meal_journal_user_date on public.apollo_meal_journal(user_id,meal_date desc);
drop policy if exists "Apollo own eligible meal journal" on public.apollo_meal_journal;
create policy "Apollo own eligible meal journal" on public.apollo_meal_journal for all to authenticated
using (user_id = (select auth.uid()) and (select public.apollo_age_band()) in ('teen','adult'))
with check (user_id = (select auth.uid()) and (select public.apollo_age_band()) in ('teen','adult'));
notify pgrst, 'reload schema';
commit;
