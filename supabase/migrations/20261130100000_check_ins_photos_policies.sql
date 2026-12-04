-- Private bucket for check-in photos: {userId}/{checkInId}/{file}. Same rules as practices_photos / areas_baseline_photos.
-- The bucket is created here when it doesn't exist yet (the older buckets were created in the dashboard).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('check_ins_photos', 'check_ins_photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "users can upload own check-in photos"
  on storage.objects for insert
  with check (
    bucket_id = 'check_ins_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );

create policy "users can read own check-in photos"
  on storage.objects for select
  using (
    bucket_id = 'check_ins_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );
