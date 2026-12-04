-- Emails and forms, edited in the admin panel (Platinum only, like the inbox).
--   * email_settings: one row (jsonb) with the email design, the team
--     notification and the automatic reply to visitors.
--   * email_templates: saved replies for the inbox's Reply dialog.
--   * forms: the contact form's editable parts and any new forms (/forms/{id}).
--     Published forms are readable by the website (anon).
--   * enquiries.form_id / answers: which form an enquiry came from, and the
--     answers to questions that have no column of their own.

-- ---------------------------------------------------------------------------
-- email_settings (a single row)
-- ---------------------------------------------------------------------------
create table public.email_settings (
  id boolean primary key default true check (id),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now()
);
insert into public.email_settings (id) values (true);

create trigger email_settings_touch before update on public.email_settings
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- email_templates
-- ---------------------------------------------------------------------------
create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 10000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger email_templates_touch before update on public.email_templates
  for each row execute function private.touch_updated_at();

insert into public.email_templates (name, subject, body, sort_order) values
  ('Thank you', 'Re: your enquiry to FernGrid Energy',
   E'Hi {firstName},\n\nThank you for contacting FernGrid Energy.\n\n\n\nBest regards,\nFernGrid Energy', 0),
  ('Book a call', 'Let''s set up a call',
   E'Hi {firstName},\n\nThank you for reaching out. We''d be glad to talk through what you need.\n\nWhich days and times work for you this week or next?\n\nBest regards,\nFernGrid Energy', 1),
  ('Need more details', 'A few questions about your enquiry',
   E'Hi {firstName},\n\nThank you for contacting FernGrid Energy. So we can help, could you tell us a little more about:\n\n- \n- \n\nBest regards,\nFernGrid Energy', 2);

-- ---------------------------------------------------------------------------
-- forms
-- ---------------------------------------------------------------------------
create table public.forms (
  id text primary key check (id ~ '^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$'),
  name text not null check (char_length(name) between 1 and 80),
  heading text not null default '' check (char_length(heading) <= 120),
  intro text not null default '' check (char_length(intro) <= 2000),
  fields jsonb not null default '[]'::jsonb check (jsonb_typeof(fields) = 'array'),
  submit_label text not null default 'Submit' check (char_length(submit_label) between 1 and 40),
  success_message text not null default '' check (char_length(success_message) <= 500),
  -- Team addresses for this form's notifications; empty: the default recipients.
  notify_to text[] not null default '{}' check (cardinality(notify_to) <= 10),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger forms_touch before update on public.forms
  for each row execute function private.touch_updated_at();

-- The contact form on /contact. Its field labels stay in the Contact page copy;
-- here: the interest options and any extra questions.
insert into public.forms (id, name, heading, fields, submit_label, is_published, sort_order) values
  ('contact', 'Contact form', 'Contact Us', $j$[
    {"id":"firstName","core":"firstName","type":"text","label":"First name","required":true},
    {"id":"lastName","core":"lastName","type":"text","label":"Last name","required":true},
    {"id":"email","core":"email","type":"email","label":"Email","required":true},
    {"id":"phone","core":"phone","type":"phone","label":"Phone","required":false},
    {"id":"business","core":"business","type":"text","label":"Business Name","required":false},
    {"id":"interests","core":"interests","type":"checkboxes","label":"I'm interested in ...","required":true,"options":[
      "A free Near-Term ERA Assumptions Questionnaire designed to plan Near-Term ERA Study Scenarios",
      "One year license of Fuel and Energy Security Tool (FEST)",
      "Assistance developing initial NERC BAL-007-1 Near Term ERA assumptions",
      "FernGrid Energy run NERC BAL 007-1 Near Term ERAs",
      "Fuel and Energy Security Tool (FEST) Training",
      "General Power Systems Training",
      "Steady State Power Systems Studies",
      "Other"
    ]},
    {"id":"message","core":"message","type":"textarea","label":"Additional Message","required":false}
  ]$j$::jsonb, 'Submit', true, 0);

-- ---------------------------------------------------------------------------
-- enquiries: which form, and the extra answers ([{ "label": …, "value": … }])
-- ---------------------------------------------------------------------------
alter table public.enquiries
  add column form_id text not null default 'contact' check (char_length(form_id) <= 60),
  add column answers jsonb not null default '[]'::jsonb check (jsonb_typeof(answers) = 'array');

create index enquiries_form_idx on public.enquiries (form_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.email_settings enable row level security;
alter table public.email_templates enable row level security;
alter table public.forms enable row level security;

revoke all on public.email_settings, public.email_templates, public.forms from anon, authenticated;
grant select on public.forms to anon;
grant select, update on public.email_settings to authenticated;
grant select, insert, update, delete on public.email_templates, public.forms to authenticated;

create policy "Platinum admins read email settings" on public.email_settings
  for select to authenticated using ((select private.admin_plan()) = 'platinum');
create policy "Platinum admins update email settings" on public.email_settings
  for update to authenticated
  using ((select private.admin_plan()) = 'platinum')
  with check ((select private.admin_plan()) = 'platinum');

create policy "Platinum admins manage email templates" on public.email_templates
  for all to authenticated
  using ((select private.admin_plan()) = 'platinum')
  with check ((select private.admin_plan()) = 'platinum');

create policy "Public reads published forms" on public.forms
  for select to anon, authenticated using (is_published);
create policy "Platinum admins read all forms" on public.forms
  for select to authenticated using ((select private.admin_plan()) = 'platinum');
create policy "Platinum admins add forms" on public.forms
  for insert to authenticated with check ((select private.admin_plan()) = 'platinum');
create policy "Platinum admins update forms" on public.forms
  for update to authenticated
  using ((select private.admin_plan()) = 'platinum')
  with check ((select private.admin_plan()) = 'platinum');
-- The contact form can't be deleted (the /contact page needs it).
create policy "Platinum admins delete forms" on public.forms
  for delete to authenticated using ((select private.admin_plan()) = 'platinum' and id <> 'contact');
