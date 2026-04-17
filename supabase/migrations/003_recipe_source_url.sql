-- Kitchen Land — Recipe source URL
-- Adds ability to save a recipe with a link back to its original web source
-- (blog post, NYT Cooking, etc.). Used for "view original online" and powers
-- the upcoming browser-extension quick-save flow.
--
-- Run this in your Supabase SQL editor.

alter table public.recipes
  add column if not exists source_url text;
