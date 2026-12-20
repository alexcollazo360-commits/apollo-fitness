begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('apollo-progress-photos', 'apollo-progress-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Restrictive policies also guard against broader permissive policies already present.
-- These restrictions apply only to the new bucket, not other Storage buckets.
drop policy if exists "Apollo photos account isolation" on storage.objects;
create policy "Apollo photos account isolation"
on storage.objects as restrictive for all to public
using (
  bucket_id <> 'apollo-progress-photos' or
  (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id <> 'apollo-progress-photos' or
  (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "Apollo photos read own" on storage.objects;
create policy "Apollo photos read own"
on storage.objects for select to authenticated
using (bucket_id = 'apollo-progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Apollo photos insert own" on storage.objects;
create policy "Apollo photos insert own"
on storage.objects for insert to authenticated
with check (bucket_id = 'apollo-progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Apollo photos delete own" on storage.objects;
create policy "Apollo photos delete own"
on storage.objects for delete to authenticated
using (bucket_id = 'apollo-progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

commit;
