-- FernGrid Energy website: admin panel schema.
--
-- Tables for the admin panel at /admin: who may sign in (admins), articles and
-- their redirects, the FAQ, per-page SEO, contact-form enquiries and the media
-- library. Row Level Security is on for every table:
--   * anon (the public website) reads only published articles, published FAQ
--     items and categories, page_seo and redirects;
--   * enquiries are inserted only by the server with the service role key;
--   * admins (rows in public.admins) read and write the rest; enquiries are
--     limited to the Platinum plan, matching the admin panel.

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  -- What the admin panel unlocks: 'platinum' = everything, 'gold' = capped (see lib/admin/plans.ts).
  plan text not null default 'platinum' check (plan in ('platinum', 'gold')),
  created_at timestamptz not null default now()
);

-- True when the signed-in user is listed in admins. SECURITY DEFINER so policies
-- can call it without granting read access to the admins table itself.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- The signed-in admin's plan, or null for anyone who isn't an admin.
create function public.admin_plan()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select plan from public.admins where user_id = (select auth.uid());
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.admin_plan() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_plan() to authenticated;

-- Keeps updated_at current on tables edited from the admin panel.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Articles (the BAL-007-1 content hub), served at /<slug>
-- ---------------------------------------------------------------------------

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  title text not null check (char_length(title) between 1 and 200),
  target_keyword text,
  meta_title text,
  meta_description text,
  excerpt text,
  body_md text not null default '',
  cover_image_url text,
  cover_image_alt text,
  author_name text not null default 'Emily',
  faq jsonb not null default '[]' check (jsonb_typeof(faq) = 'array'), -- [{ "q": "...", "a": "markdown" }]
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- A published article always has a publish date, and a cover image always has alt text.
  constraint articles_published_has_date check (status = 'draft' or published_at is not null),
  constraint articles_cover_has_alt check (cover_image_url is null or coalesce(btrim(cover_image_alt), '') <> '')
);

create index articles_published_idx on public.articles (published_at desc) where status = 'published';

-- Old article paths → new ones, created when a published article's slug changes.
create table public.redirects (
  from_path text primary key check (from_path ~ '^/[a-z0-9-]+$'),
  to_path text not null check (to_path ~ '^/'),
  created_at timestamptz not null default now(),
  check (from_path <> to_path)
);

-- ---------------------------------------------------------------------------
-- FAQ (/faq)
-- ---------------------------------------------------------------------------

create table public.faq_categories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null,
  sort_order int not null default 0,
  is_published boolean not null default true
);

create table public.faq_items (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id text not null references public.faq_categories (id) on delete cascade,
  question text not null,
  answer_md text not null,
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array'), -- [{ "text": "...", "href": "..." }]
  sort_order int not null default 0,
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

create index faq_items_category_idx on public.faq_items (category_id, sort_order);

create trigger faq_items_touch before update on public.faq_items
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Page SEO: one row per core page path
-- ---------------------------------------------------------------------------

create table public.page_seo (
  path text primary key check (path ~ '^/([a-z0-9-]+)?$'),
  meta_title text,
  meta_description text,
  target_keyword text,
  og_image_url text,
  updated_at timestamptz not null default now()
);

create trigger page_seo_touch before update on public.page_seo
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Enquiries (contact form)
-- ---------------------------------------------------------------------------

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  first_name text not null check (char_length(first_name) between 1 and 100),
  last_name text not null check (char_length(last_name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  phone text check (char_length(phone) <= 40),
  company text check (char_length(company) <= 200),
  interests text[] not null check (cardinality(interests) between 1 and 20),
  message text check (char_length(message) <= 5000),
  source_page text check (char_length(source_page) <= 200),
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  notes text check (char_length(notes) <= 10000),
  email_sent boolean not null default false,
  -- Salted SHA-256 of the sender's IP, used only for the per-IP rate limit.
  ip_hash text
);

create index enquiries_created_idx on public.enquiries (created_at desc);
create index enquiries_ip_idx on public.enquiries (ip_hash, created_at desc);

-- ---------------------------------------------------------------------------
-- Media library (files live in the 'media' storage bucket)
-- ---------------------------------------------------------------------------

create table public.media (
  id uuid primary key default gen_random_uuid(),
  path text not null unique, -- path inside the 'media' bucket
  url text not null,
  alt text not null check (btrim(alt) <> ''),
  width int,
  height int,
  bytes int,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.admins enable row level security;
alter table public.articles enable row level security;
alter table public.redirects enable row level security;
alter table public.faq_categories enable row level security;
alter table public.faq_items enable row level security;
alter table public.page_seo enable row level security;
alter table public.enquiries enable row level security;
alter table public.media enable row level security;

-- Table privileges: RLS decides which rows; these decide which operations a role
-- may attempt at all. anon only ever reads the public tables.
revoke all on public.admins, public.articles, public.redirects, public.faq_categories,
  public.faq_items, public.page_seo, public.enquiries, public.media from anon, authenticated;
grant select on public.articles, public.redirects, public.faq_categories, public.faq_items, public.page_seo to anon;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.articles, public.redirects, public.faq_categories,
  public.faq_items, public.page_seo, public.media to authenticated;
grant select, update, delete on public.enquiries to authenticated;

-- admins: each user may read their own row (the panel checks it on sign-in).
-- Rows are added by hand or with the service role; nobody can change them through the API.
create policy "Users read their own admin row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- articles
create policy "Public reads published articles" on public.articles
  for select to anon, authenticated using (status = 'published');
create policy "Admins read all articles" on public.articles
  for select to authenticated using ((select public.is_admin()));
create policy "Admins insert articles" on public.articles
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update articles" on public.articles
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete articles" on public.articles
  for delete to authenticated using ((select public.is_admin()));

-- redirects: public (the article route follows them)
create policy "Public reads redirects" on public.redirects
  for select to anon, authenticated using (true);
create policy "Admins insert redirects" on public.redirects
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update redirects" on public.redirects
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete redirects" on public.redirects
  for delete to authenticated using ((select public.is_admin()));

-- faq_categories
create policy "Public reads published FAQ categories" on public.faq_categories
  for select to anon, authenticated using (is_published);
create policy "Admins read all FAQ categories" on public.faq_categories
  for select to authenticated using ((select public.is_admin()));
create policy "Admins insert FAQ categories" on public.faq_categories
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update FAQ categories" on public.faq_categories
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete FAQ categories" on public.faq_categories
  for delete to authenticated using ((select public.is_admin()));

-- faq_items
create policy "Public reads published FAQ items" on public.faq_items
  for select to anon, authenticated using (is_published);
create policy "Admins read all FAQ items" on public.faq_items
  for select to authenticated using ((select public.is_admin()));
create policy "Admins insert FAQ items" on public.faq_items
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update FAQ items" on public.faq_items
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete FAQ items" on public.faq_items
  for delete to authenticated using ((select public.is_admin()));

-- page_seo
create policy "Public reads page SEO" on public.page_seo
  for select to anon, authenticated using (true);
create policy "Admins insert page SEO" on public.page_seo
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update page SEO" on public.page_seo
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete page SEO" on public.page_seo
  for delete to authenticated using ((select public.is_admin()));

-- enquiries: no insert policy at all (the server inserts with the service role
-- after validating). Platinum admins read and work the inbox.
create policy "Platinum admins read enquiries" on public.enquiries
  for select to authenticated using ((select public.admin_plan()) = 'platinum');
create policy "Platinum admins update enquiries" on public.enquiries
  for update to authenticated
  using ((select public.admin_plan()) = 'platinum') with check ((select public.admin_plan()) = 'platinum');
create policy "Platinum admins delete enquiries" on public.enquiries
  for delete to authenticated using ((select public.admin_plan()) = 'platinum');

-- media rows: admins only (the files themselves are public through the bucket)
create policy "Admins read media" on public.media
  for select to authenticated using ((select public.is_admin()));
create policy "Admins insert media" on public.media
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update media" on public.media
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete media" on public.media
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Storage: 'media' bucket, public read, admin-only writes, images up to 5 MB
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read goes through the bucket's public URL, which needs no policy; listing
-- the bucket through the API is limited to admins.
create policy "Admins read media files" on storage.objects
  for select to authenticated using (bucket_id = 'media' and (select public.is_admin()));
create policy "Admins upload media files" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and (select public.is_admin()));
create policy "Admins update media files" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin())) with check (bucket_id = 'media' and (select public.is_admin()));
create policy "Admins delete media files" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and (select public.is_admin()));
