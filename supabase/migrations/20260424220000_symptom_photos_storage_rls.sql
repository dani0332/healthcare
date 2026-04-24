-- Private bucket for symptom journal images (no public access).
-- Create the bucket if it does not exist (e.g. not already created in the dashboard).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select
  'symptom-photos',
  'symptom-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']::text[]
where not exists (select 1 from storage.buckets where id = 'symptom-photos');

-- Authenticated users may read objects only under care profiles they own or belong to.
drop policy if exists "symptom_photos_select" on storage.objects;
create policy "symptom_photos_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'symptom-photos'
    and (
      exists (
        select 1
        from public.care_profiles p
        where p.id = split_part(name, '/', 1)::uuid
          and p.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.care_circle_members m
        where m.profile_id = split_part(name, '/', 1)::uuid
          and m.user_id = auth.uid()
      )
    )
  );

-- Same rule for upload (insert).
drop policy if exists "symptom_photos_insert" on storage.objects;
create policy "symptom_photos_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'symptom-photos'
    and (
      exists (
        select 1
        from public.care_profiles p
        where p.id = split_part(name, '/', 1)::uuid
          and p.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.care_circle_members m
        where m.profile_id = split_part(name, '/', 1)::uuid
          and m.user_id = auth.uid()
      )
    )
  );

-- And for delete.
drop policy if exists "symptom_photos_delete" on storage.objects;
create policy "symptom_photos_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'symptom-photos'
    and (
      exists (
        select 1
        from public.care_profiles p
        where p.id = split_part(name, '/', 1)::uuid
          and p.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.care_circle_members m
        where m.profile_id = split_part(name, '/', 1)::uuid
          and m.user_id = auth.uid()
      )
    )
  );

-- No policy for `anon` — the bucket remains private (public = false).
