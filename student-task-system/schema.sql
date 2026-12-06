-- FocusTime database schema (run once in Supabase SQL Editor)

-- ========== TASKS ==========
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

drop policy if exists "Users can read own tasks" on public.tasks;
create policy "Users can read own tasks"
  on public.tasks for select to authenticated
  using (auth.uid() = user_id);

-- No insert/update/delete policies on purpose:
-- only the Edge Functions (service role) can write.

-- ========== PROFILES ==========
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar_url text,
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_unique
  on public.profiles (lower(username));

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = user_id);

-- ========== PERMISSIONS ==========
grant usage on schema public to anon, authenticated, service_role;

-- Browser: read only (RLS limits it to own rows)
grant select on public.tasks to authenticated;
grant select on public.profiles to authenticated;

-- Edge Functions: full access
grant select, insert, update, delete on public.tasks to service_role;
grant select, insert, update, delete on public.profiles to service_role;

-- ========== STORAGE ==========
-- Public bucket so profile pictures can be displayed.
-- Uploads happen only through the update-profile Edge Function.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;
