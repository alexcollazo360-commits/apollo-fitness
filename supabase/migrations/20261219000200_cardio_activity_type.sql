-- Safe to run after the indoor/outdoor migration, or if it has not been applied yet.
alter table public.run_entries
  add column if not exists run_mode text not null default 'outdoor'
    check (run_mode in ('indoor', 'outdoor'));

alter table public.run_entries
  add column if not exists activity_type text not null default 'run'
    check (activity_type in ('run', 'cycling'));

notify pgrst, 'reload schema';
