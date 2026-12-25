-- TASKLY release center. The first owner must be assigned manually by a trusted
-- project owner through the Supabase SQL editor after authentication is enabled.

create table if not exists public.creator_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role = 'owner'),
  created_at timestamptz not null default now()
);

create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  edition text not null default 'public' check (edition in ('public', 'creator')),
  version_code integer not null check (version_code > 0),
  version_name text not null check (length(version_name) between 1 and 40),
  release_notes text not null default '' check (length(release_notes) <= 10000),
  apk_path text not null unique,
  sha256 text not null check (sha256 ~ '^[a-fA-F0-9]{64}$'),
  apk_size bigint not null check (apk_size > 0),
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (edition, version_code)
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  body text not null check (length(body) between 1 and 5000),
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.creator_roles enable row level security;
alter table public.app_releases enable row level security;
alter table public.announcements enable row level security;

-- Public clients can read published release metadata and published notices only.
drop policy if exists "public can read published releases" on public.app_releases;
create policy "public can read published releases"
  on public.app_releases for select
  to anon, authenticated
  using (edition = 'public' and is_published = true);

drop policy if exists "public can read published announcements" on public.announcements;
create policy "public can read published announcements"
  on public.announcements for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "users can read own creator role" on public.creator_roles;
create policy "users can read own creator role"
  on public.creator_roles for select
  to authenticated
  using (auth.uid() = user_id);

-- No client write policies are intentional. Edge Functions use the service-role
-- key only after validating the caller's JWT and creator_roles membership.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('taskly-releases', 'taskly-releases', true, 104857600,
        array['application/vnd.android.package-archive', 'application/octet-stream'])
on conflict (id) do update
set public = true, file_size_limit = 104857600,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public can download TASKLY releases" on storage.objects;
create policy "public can download TASKLY releases"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'taskly-releases');

-- Deliberately no INSERT/UPDATE/DELETE policy for clients. Uploads are performed
-- through short-lived signed URLs created by the authenticated Edge Function.
