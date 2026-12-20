begin;

create table if not exists public.scheduled_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('strength', 'run', 'cycling', 'Breakfast', 'Lunch', 'Dinner', 'Snacks')),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  notes text not null default '' check (char_length(notes) <= 500),
  start_date date not null,
  local_time time(0) without time zone not null check (local_time < time '24:00'),
  repeat_rule text not null default 'none' check (repeat_rule in ('none', 'daily', 'weekly')),
  end_date date,
  created_at timestamptz not null default now(),
  check (end_date is null or (repeat_rule <> 'none' and end_date >= start_date))
);

create index if not exists scheduled_plans_user_date_idx on public.scheduled_plans (user_id, start_date);
alter table public.scheduled_plans enable row level security;
revoke all on public.scheduled_plans from public, anon;
grant select, insert, update, delete on public.scheduled_plans to authenticated;

drop policy if exists "Apollo schedule account guard" on public.scheduled_plans;
create policy "Apollo schedule account guard" on public.scheduled_plans
as restrictive for all to public
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Apollo manage own schedule" on public.scheduled_plans;
create policy "Apollo manage own schedule" on public.scheduled_plans
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
commit;
