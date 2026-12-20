-- Preserve existing run history. Legacy sessions were recorded as outdoor runs.
alter table public.run_entries
  add column if not exists run_mode text not null default 'outdoor'
    check (run_mode in ('indoor', 'outdoor'));

notify pgrst, 'reload schema';
