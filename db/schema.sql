-- Kitchen Land — Plain PostgreSQL Schema (Neon / Self-Hosted Postgres + Better Auth)
-- Idempotent: safe to re-run.

create extension if not exists "pgcrypto";

-- ── Better Auth Core Tables ───────────────────────────────────────────────────

create table if not exists public."user" (
  id text primary key,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table if not exists public."session" (
  id text primary key,
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references public."user"(id) on delete cascade
);

create table if not exists public."account" (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references public."user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table if not exists public."verification" (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create index if not exists idx_session_user_id on public."session"("userId");
create index if not exists idx_account_user_id on public."account"("userId");

-- ── Kitchen Land Application Tables ───────────────────────────────────────────

create table if not exists public.profiles (
  user_id text primary key references public."user"(id) on delete cascade,
  display_name text,
  preferences jsonb default '{}',
  created_at timestamptz default now()
);

create table if not exists public.inventory_items (
  item_id uuid default gen_random_uuid() primary key,
  user_id text not null references public."user"(id) on delete cascade,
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

create table if not exists public.recipes (
  recipe_id uuid default gen_random_uuid() primary key,
  user_id text not null references public."user"(id) on delete cascade,
  title text not null,
  description text,
  ingredients jsonb not null default '[]',
  instructions text,
  prep_complexity text not null check (prep_complexity in ('Easy', 'Medium', 'Involved')),
  prep_time_minutes integer,
  tags text[] default '{}',
  source_notes text,
  source_file_path text,
  source_file_type text,
  source_file_name text,
  source_url text,
  created_at timestamptz default now(),
  times_used integer default 0,
  last_used_at timestamptz
);

create table if not exists public.meal_plans (
  plan_id uuid default gen_random_uuid() primary key,
  user_id text not null references public."user"(id) on delete cascade,
  week_start_date date not null,
  created_at timestamptz default now(),
  status text not null check (status in ('draft', 'active', 'archived')) default 'draft'
);

create table if not exists public.meal_plan_days (
  day_id uuid default gen_random_uuid() primary key,
  plan_id uuid not null references public.meal_plans(plan_id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  recipe_id uuid references public.recipes(recipe_id) on delete set null,
  custom_meal_name text,
  notes text,
  position integer not null,
  from_library boolean default true,
  key_inventory_items_used text[] default '{}',
  ai_note text,
  cooked_at timestamptz
);

create table if not exists public.shopping_lists (
  list_id uuid default gen_random_uuid() primary key,
  plan_id uuid not null references public.meal_plans(plan_id) on delete cascade,
  user_id text not null references public."user"(id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists public.shopping_list_items (
  list_item_id uuid default gen_random_uuid() primary key,
  list_id uuid not null references public.shopping_lists(list_id) on delete cascade,
  ingredient_name text not null,
  quantity text not null,
  unit text,
  meal_plan_day_ids uuid[] default '{}',
  category text not null check (category in ('Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Other')) default 'Other',
  checked boolean default false
);

create index if not exists idx_inventory_user_added on public.inventory_items(user_id, added_at desc);
create index if not exists idx_recipes_user_created on public.recipes(user_id, created_at desc);
create index if not exists idx_meal_plans_user_status on public.meal_plans(user_id, status, created_at desc);
create index if not exists idx_meal_plan_days_plan on public.meal_plan_days(plan_id, position);
create index if not exists idx_meal_plan_days_recipe on public.meal_plan_days(recipe_id);
create index if not exists idx_shopping_lists_plan on public.shopping_lists(plan_id, created_at desc);
create index if not exists idx_shopping_list_items_list on public.shopping_list_items(list_id);
