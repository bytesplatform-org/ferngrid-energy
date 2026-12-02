-- Page copy edited in the admin (Home, About, NERC, FEST, Contact, Site Settings).
--
--   site_content     one row per top-level content key (see lib/admin/site-content.ts);
--                    the site merges it over the defaults in lib/content.ts.
--   content_styles   per-field design overrides, keyed by the field's path
--                    ("about.hero.statement"): rich text, HTML tag, animation, CSS.
--   design_templates reusable styles (tag, animation, CSS) saved by admins.
--   content_changes  who saved which page when (history, and the Gold plan limits).
--
-- The public site (anon) reads site_content and content_styles. Only admins write;
-- custom CSS is checked again on the server and limited to Platinum.

create table public.site_content (
  key text primary key check (key ~ '^[a-zA-Z]+$'),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table public.content_styles (
  path text primary key check (path ~ '^[a-zA-Z]+(\.[a-zA-Z0-9]+)+$' and char_length(path) <= 200),
  style jsonb not null check (jsonb_typeof(style) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.design_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  style jsonb not null check (jsonb_typeof(style) = 'object'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.content_changes (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  page_id text not null,
  text_changed boolean not null default false,
  images int not null default 0 check (images >= 0),
  summary text check (char_length(summary) <= 500),
  created_at timestamptz not null default now()
);
create index content_changes_user_idx on public.content_changes (user_id, created_at desc);
create index content_changes_page_idx on public.content_changes (page_id, created_at desc);

create trigger site_content_touch before update on public.site_content
  for each row execute function private.touch_updated_at();
create trigger content_styles_touch before update on public.content_styles
  for each row execute function private.touch_updated_at();

alter table public.site_content enable row level security;
alter table public.content_styles enable row level security;
alter table public.design_templates enable row level security;
alter table public.content_changes enable row level security;

revoke all on public.site_content, public.content_styles, public.design_templates, public.content_changes from anon, authenticated;
grant select on public.site_content, public.content_styles to anon;
grant select, insert, update, delete on public.site_content, public.content_styles, public.design_templates to authenticated;
grant select, insert on public.content_changes to authenticated;

create policy "Public reads site content" on public.site_content for select to anon using (true);
create policy "Admins read site content" on public.site_content for select to authenticated using ((select private.is_admin()));
create policy "Admins insert site content" on public.site_content for insert to authenticated with check ((select private.is_admin()));
create policy "Admins update site content" on public.site_content for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete site content" on public.site_content for delete to authenticated using ((select private.is_admin()));

create policy "Public reads content styles" on public.content_styles for select to anon using (true);
create policy "Admins read content styles" on public.content_styles for select to authenticated using ((select private.is_admin()));
create policy "Admins insert content styles" on public.content_styles for insert to authenticated with check ((select private.is_admin()));
create policy "Admins update content styles" on public.content_styles for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete content styles" on public.content_styles for delete to authenticated using ((select private.is_admin()));

create policy "Admins read templates" on public.design_templates for select to authenticated using ((select private.is_admin()));
create policy "Admins insert templates" on public.design_templates for insert to authenticated with check ((select private.is_admin()));
create policy "Admins update templates" on public.design_templates for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete templates" on public.design_templates for delete to authenticated using ((select private.is_admin()));

create policy "Admins read content history" on public.content_changes for select to authenticated using ((select private.is_admin()));
create policy "Admins add content history" on public.content_changes for insert to authenticated
  with check ((select private.is_admin()) and user_id = (select auth.uid()));
