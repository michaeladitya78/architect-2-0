-- Architect 2.0 — Supabase Postgres Schema (Part C7)
-- Strict Row-Level Security: owner only.
-- IMPORTANT: User LLM API keys are NEVER stored in Supabase. They remain
-- encrypted client-side in IndexedDB via WebCrypto AES-GCM.

create extension if not exists "pgcrypto";

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  default_lens text not null default 'simple' check (default_lens in ('simple', 'studio', 'code')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  description text not null default '',
  template text,
  status text not null default 'draft' check (status in ('draft', 'building', 'live')),
  github_repo text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_owner_updated
  on public.projects(owner_id, updated_at desc);

alter table public.projects enable row level security;

create policy "projects_owner_all"
  on public.projects for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- 3. Versions (immutable snapshots of files, plan, and agent graph)
create table if not exists public.versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  files jsonb not null default '[]'::jsonb,
  plan jsonb not null default '{}'::jsonb,
  agents jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_versions_project_created
  on public.versions(project_id, created_at desc);

alter table public.versions enable row level security;

create policy "versions_owner_all"
  on public.versions for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = versions.project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = versions.project_id and p.owner_id = auth.uid()
    )
  );

-- 4. Messages (conversation turns, question cards, plan/build events)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_project_created
  on public.messages(project_id, created_at asc);

alter table public.messages enable row level security;

create policy "messages_owner_all"
  on public.messages for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = messages.project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = messages.project_id and p.owner_id = auth.uid()
    )
  );

-- 5. Deployments
create table if not exists public.deployments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  target text not null check (target in ('architect', 'free_stack', 'self_host')),
  status text not null default 'building' check (status in ('building', 'checks', 'releasing', 'live', 'failed')),
  url text,
  log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_deployments_project_created
  on public.deployments(project_id, created_at desc);

alter table public.deployments enable row level security;

create policy "deployments_owner_all"
  on public.deployments for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = deployments.project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = deployments.project_id and p.owner_id = auth.uid()
    )
  );

-- 6. Usage Events (token & cost telemetry)
create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  model text not null,
  tokens_in int not null default 0 check (tokens_in >= 0),
  tokens_out int not null default 0 check (tokens_out >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_usage_events_owner_created
  on public.usage_events(owner_id, created_at desc);

alter table public.usage_events enable row level security;

create policy "usage_events_owner_all"
  on public.usage_events for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- 7. Auto-create profile row on auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, default_lens)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1), 'Builder'),
    'simple'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 8. Public read access ONLY for released live deployments (/live/[slug])
create policy "deployments_public_read_live"
  on public.deployments for select
  using (status = 'live');

