-- Kitchen Land — Track when a meal plan day gets cooked
-- Run this in Supabase SQL Editor.

alter table public.meal_plan_days
  add column if not exists cooked_at timestamptz;
