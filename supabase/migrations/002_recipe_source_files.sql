-- Kitchen Land — Recipe source files
-- Adds support for storing the original file a recipe was parsed from,
-- so users can re-check for OCR/copy errors against the source.
--
-- Run this in your Supabase SQL editor.

-- 1. Add columns to recipes table
alter table public.recipes
  add column if not exists source_file_path text,
  add column if not exists source_file_type text,
  add column if not exists source_file_name text;

-- 2. Create the storage bucket for recipe files (images, PDFs)
insert into storage.buckets (id, name, public)
values ('recipe-files', 'recipe-files', false)
on conflict (id) do nothing;

-- 3. Storage RLS: users can only read/write their own files.
--    Files are stored under `<user_id>/<uuid-filename>` so the first path
--    segment always equals the owning user's UUID.

drop policy if exists "Users can upload their own recipe files" on storage.objects;
drop policy if exists "Users can read their own recipe files" on storage.objects;
drop policy if exists "Users can update their own recipe files" on storage.objects;
drop policy if exists "Users can delete their own recipe files" on storage.objects;

create policy "Users can upload their own recipe files"
  on storage.objects for insert
  with check (
    bucket_id = 'recipe-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can read their own recipe files"
  on storage.objects for select
  using (
    bucket_id = 'recipe-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can update their own recipe files"
  on storage.objects for update
  using (
    bucket_id = 'recipe-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete their own recipe files"
  on storage.objects for delete
  using (
    bucket_id = 'recipe-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
