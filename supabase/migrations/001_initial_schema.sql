-- Kitchen Land — Initial Schema Migration (idempotent)
-- Safe to re-run; uses `if not exists` and drops policies before recreating.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Users (extends Supabase auth.users)
create table if not exists public.profiles (
  user_id uuid references auth.users(id) on delete cascade primary key,
  display_name text,
  preferences jsonb default '{}',
  created_at timestamptz default now()
);

-- Inventory Items
create table if not exists public.inventory_items (
  item_id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  quantity text not null,
  unit text,
  category text not null check (category in ('Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Other')),
  perishability_tier text not null check (perishability_tier in ('use_this_week', 'use_within_two_weeks', 'pantry_staple')),
  expiration_date date,
  source text not null check (source in ('manual', 'audio', 'text')) default 'manual',
  added_at timestamptz default now(),
  used boolean default false,
  notes text
);

-- Recipes (private per user — never shared)
create table if not exists public.recipes (
  recipe_id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  description text,
  ingredients jsonb not null default '[]',
  instructions text,
  prep_complexity text not null check (prep_complexity in ('Easy', 'Medium', 'Involved')),
  prep_time_minutes integer,
  tags text[] default '{}',
  source_notes text,
  created_at timestamptz default now(),
  times_used integer default 0,
  last_used_at timestamptz
);

-- Meal Plans
create table if not exists public.meal_plans (
  plan_id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  week_start_date date not null,
  created_at timestamptz default now(),
  status text not null check (status in ('draft', 'active', 'archived')) default 'draft'
);

-- Meal Plan Days
create table if not exists public.meal_plan_days (
  day_id uuid default gen_random_uuid() primary key,
  plan_id uuid references public.meal_plans(plan_id) on delete cascade not null,
  day_of_week text not null check (day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  recipe_id uuid references public.recipes(recipe_id) on delete set null,
  custom_meal_name text,
  notes text,
  position integer not null,
  from_library boolean default true,
  key_inventory_items_used text[] default '{}',
  ai_note text
);

-- Shopping Lists
create table if not exists public.shopping_lists (
  list_id uuid default gen_random_uuid() primary key,
  plan_id uuid references public.meal_plans(plan_id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz default now()
);

-- Shopping List Items
create table if not exists public.shopping_list_items (
  list_item_id uuid default gen_random_uuid() primary key,
  list_id uuid references public.shopping_lists(list_id) on delete cascade not null,
  ingredient_name text not null,
  quantity text not null,
  unit text,
  meal_plan_day_ids uuid[] default '{}',
  category text not null check (category in ('Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Other')) default 'Other',
  checked boolean default false
);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.inventory_items enable row level security;
alter table public.recipes enable row level security;
alter table public.meal_plans enable row level security;
alter table public.meal_plan_days enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;

-- Policies (drop first to make this idempotent)
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can manage own inventory" on public.inventory_items;
drop policy if exists "Users can manage own recipes" on public.recipes;
drop policy if exists "Users can manage own meal plans" on public.meal_plans;
drop policy if exists "Users can manage own meal plan days" on public.meal_plan_days;
drop policy if exists "Users can manage own shopping lists" on public.shopping_lists;
drop policy if exists "Users can manage own shopping list items" on public.shopping_list_items;

create policy "Users can view own profile" on public.profiles for select using (auth.uid() = user_id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = user_id);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = user_id);

create policy "Users can manage own inventory" on public.inventory_items for all using (auth.uid() = user_id);
create policy "Users can manage own recipes" on public.recipes for all using (auth.uid() = user_id);
create policy "Users can manage own meal plans" on public.meal_plans for all using (auth.uid() = user_id);

create policy "Users can manage own meal plan days" on public.meal_plan_days for all
  using (exists (select 1 from public.meal_plans where meal_plans.plan_id = meal_plan_days.plan_id and meal_plans.user_id = auth.uid()));

create policy "Users can manage own shopping lists" on public.shopping_lists for all using (auth.uid() = user_id);

create policy "Users can manage own shopping list items" on public.shopping_list_items for all
  using (exists (select 1 from public.shopping_lists where shopping_lists.list_id = shopping_list_items.list_id and shopping_lists.user_id = auth.uid()));

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, new.raw_user_meta_data->>'full_name')
  on conflict (user_id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
