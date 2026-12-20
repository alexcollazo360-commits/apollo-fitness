begin;

-- Server-only, short-lived guard against uploads while an account is deleted.
create table if not exists public.apollo_account_deletion_locks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  request_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.apollo_account_deletion_locks enable row level security;
revoke all on public.apollo_account_deletion_locks from public, anon, authenticated;
grant select, insert, delete on public.apollo_account_deletion_locks to service_role;

create or replace function public.apollo_progress_upload_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users where id = (select auth.uid()))
    and not exists (
      select 1 from public.apollo_account_deletion_locks
      where user_id = (select auth.uid())
        and created_at > now() - interval '15 minutes'
    );
$$;

revoke all on function public.apollo_progress_upload_allowed() from public;
grant execute on function public.apollo_progress_upload_allowed() to authenticated;

-- Existing owner/folder rules still apply. Prevent stale JWTs from creating
-- files after account deletion and prevent writes during cleanup.
drop policy if exists "Apollo photos active account insert" on storage.objects;
create policy "Apollo photos active account insert" on storage.objects
as restrictive for insert to authenticated
with check (
  bucket_id <> 'apollo-progress-photos' or (select public.apollo_progress_upload_allowed())
);

drop policy if exists "Apollo photos active account update" on storage.objects;
create policy "Apollo photos active account update" on storage.objects
as restrictive for update to authenticated
using (
  bucket_id <> 'apollo-progress-photos' or (select public.apollo_progress_upload_allowed())
)
with check (
  bucket_id <> 'apollo-progress-photos' or (select public.apollo_progress_upload_allowed())
);

notify pgrst, 'reload schema';
commit;
