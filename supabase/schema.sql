-- PROJECT NEXUS Supabase schema
-- Run this in Supabase SQL Editor. Browser clients use only the publishable/anon key.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default '',
  role text not null default 'reader' check (role in ('reader','admin')),
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.disabled = false
  );
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.manga (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  author text not null default '',
  description text not null default '',
  genres text[] not null default '{}',
  status text not null default 'Ongoing',
  cover_path text,
  featured boolean not null default false,
  popular boolean not null default false,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  manga_id uuid not null references public.manga(id) on delete cascade,
  chapter_number numeric(8,2) not null,
  title text not null default '',
  published boolean not null default false,
  release_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (manga_id, chapter_number)
);

create table if not exists public.chapter_pages (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  page_number integer not null check (page_number > 0),
  storage_path text not null,
  created_at timestamptz not null default now(),
  unique (chapter_id, page_number)
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.reader_saved_manga (
  user_id uuid not null references auth.users(id) on delete cascade,
  manga_id uuid not null references public.manga(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, manga_id)
);

create table if not exists public.reading_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  manga_id uuid not null references public.manga(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  page_number integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, manga_id)
);

alter table public.profiles enable row level security;
alter table public.manga enable row level security;
alter table public.chapters enable row level security;
alter table public.chapter_pages enable row level security;
alter table public.site_settings enable row level security;
alter table public.reader_saved_manga enable row level security;
alter table public.reading_progress enable row level security;

create policy "Profiles are readable by their owner or admins" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "Users may update their own public profile fields" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = 'reader' and disabled = false);
create policy "Admins manage profiles" on public.profiles
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public reads published manga" on public.manga
  for select to anon, authenticated using (published or (select public.is_admin()));
create policy "Admins manage manga" on public.manga
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public reads released chapters" on public.chapters
  for select to anon, authenticated using (
    (published and release_at <= now() and exists (
      select 1 from public.manga m where m.id = manga_id and m.published
    )) or (select public.is_admin())
  );
create policy "Admins manage chapters" on public.chapters
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public reads pages of released chapters" on public.chapter_pages
  for select to anon, authenticated using (
    exists (select 1 from public.chapters c join public.manga m on m.id=c.manga_id
      where c.id=chapter_id and c.published and c.release_at <= now() and m.published)
    or (select public.is_admin())
  );
create policy "Admins manage chapter pages" on public.chapter_pages
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public reads site settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "Admins manage site settings" on public.site_settings
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Readers manage own saved manga" on public.reader_saved_manga
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Readers manage own progress" on public.reading_progress
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nexus-media', 'nexus-media', true, 20971520, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 20971520,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create policy "Public reads published media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'nexus-media');
create policy "Admins upload nexus media" on storage.objects
  for insert to authenticated with check (bucket_id = 'nexus-media' and (select public.is_admin()));
create policy "Admins update nexus media" on storage.objects
  for update to authenticated using (bucket_id = 'nexus-media' and (select public.is_admin()))
  with check (bucket_id = 'nexus-media' and (select public.is_admin()));
create policy "Admins delete nexus media" on storage.objects
  for delete to authenticated using (bucket_id = 'nexus-media' and (select public.is_admin()));

grant select on public.manga, public.chapters, public.chapter_pages, public.site_settings to anon, authenticated;
grant insert, update, delete on public.manga, public.chapters, public.chapter_pages, public.site_settings to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.reader_saved_manga to authenticated;
grant select, insert, update, delete on public.reading_progress to authenticated;
