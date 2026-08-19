-- Newsletters v0.2.0
-- Run in a new Supabase project's SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(user_id, name)
);

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  folder_id uuid references public.folders(id) on delete set null,
  auto_import boolean not null default true,
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, email)
);

create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gmail_message_id text not null,
  source_id uuid references public.sources(id) on delete set null,
  source_name text not null default '',
  source_email text not null default '',
  folder_id uuid references public.folders(id) on delete set null,
  published_at timestamptz,
  imported_at timestamptz not null default now(),
  unread boolean not null default true,
  queued_at timestamptz,
  favorited_at timestamptz,
  trashed_at timestamptz,
  not_newsletter boolean not null default false,
  review_suggested boolean not null default false,
  title text not null default '',
  excerpt text not null default '',
  reader_content text not null default '',
  original_html text not null default '',
  links jsonb not null default '[]'::jsonb,
  raw_headers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, gmail_message_id)
);

-- Personal app: one settings row called "app".
create table if not exists public.settings (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  theme text not null default 'light',
  view text not null default 'new',
  search text not null default '',
  favorites_sort text not null default 'published',
  links_tab text not null default 'all',
  reader_size integer not null default 20,
  reader_line numeric not null default 1.65,
  reader_width integer not null default 780,
  reader_font text not null default 'Georgia',
  ignored_message_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create index if not exists issues_user_published_idx on public.issues(user_id, published_at desc);
create index if not exists issues_user_unread_idx on public.issues(user_id, unread) where trashed_at is null;
create index if not exists issues_user_queue_idx on public.issues(user_id, queued_at desc) where queued_at is not null and trashed_at is null;
create index if not exists issues_user_favorite_idx on public.issues(user_id, favorited_at desc) where favorited_at is not null and trashed_at is null;
create index if not exists issues_user_trash_idx on public.issues(user_id, trashed_at desc) where trashed_at is not null;

alter table public.folders enable row level security;
alter table public.sources enable row level security;
alter table public.issues enable row level security;
alter table public.settings enable row level security;

revoke all on public.folders, public.sources, public.issues, public.settings from anon;
grant select, insert, update, delete on public.folders, public.sources, public.issues, public.settings to authenticated;

create policy "folders own rows" on public.folders for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "sources own rows" on public.sources for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "issues own rows" on public.issues for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "settings own row" on public.settings for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
