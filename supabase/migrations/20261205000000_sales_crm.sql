-- The sales CRM (Sales Overview, Pipeline, Accounts, Outreach, Tasks, Marketing).
-- Until now these records were a demo kept in the browser; from here they live
-- in Supabase. Like the enquiry inbox, the whole section is Platinum-only.
--
-- Ids are text: the admin panel creates them in the browser (e.g. "acc-m3x9k2")
-- so a change shows at once, then saves it. Column names are the snake_case of
-- the app's field names (peakMw -> peak_mw), which the sync code relies on.
-- inserted_at only keeps lists in a stable order.

create table public.sales_accounts (
  id text primary key check (char_length(id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 200),
  region text not null check (region in ('WECC', 'MRO', 'NPCC', 'RF', 'SERC', 'Texas RE')),
  peak_mw numeric not null default 0 check (peak_mw >= 0),
  fuels text[] not null default '{}',
  inventoried boolean not null default false,
  readiness text not null default 'not-started' check (readiness in ('not-started', 'planning', 'own-tool', 'outsourced', 'on-fest')),
  source text not null check (source in ('Website enquiry', 'Referral', 'Conference', 'LinkedIn', 'Outbound', 'Questionnaire')),
  website text not null default '' check (char_length(website) <= 500),
  notes text not null default '' check (char_length(notes) <= 10000),
  created_at timestamptz not null default now(),
  inserted_at timestamptz not null default now()
);

create table public.sales_contacts (
  id text primary key check (char_length(id) between 1 and 64),
  account_id text not null references public.sales_accounts (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  title text not null default '' check (char_length(title) <= 200),
  email text not null default '' check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 40),
  role text not null check (role in ('Decision maker', 'Champion', 'Technical', 'Procurement')),
  inserted_at timestamptz not null default now()
);
create index sales_contacts_account_idx on public.sales_contacts (account_id);

create table public.sales_templates (
  id text primary key check (char_length(id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 200),
  category text not null default '' check (char_length(category) <= 100),
  subject text not null default '' check (char_length(subject) <= 300),
  body text not null default '' check (char_length(body) <= 20000),
  inserted_at timestamptz not null default now()
);

create table public.sales_sequences (
  id text primary key check (char_length(id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 1000),
  active boolean not null default true,
  -- [{ day, kind: "email" | "task", templateId?, title? }]
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array'),
  inserted_at timestamptz not null default now()
);

create table public.sales_deals (
  id text primary key check (char_length(id) between 1 and 64),
  account_id text not null references public.sales_accounts (id) on delete cascade,
  contact_id text not null references public.sales_contacts (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  stage text not null check (stage in ('new', 'questionnaire-sent', 'questionnaire-returned', 'consultation', 'demo', 'proposal', 'won', 'onboarding', 'lost')),
  package text not null check (package in ('basic', 'standard', 'premium', 'training', 'studies')),
  value numeric not null default 0 check (value >= 0),
  source text not null check (source in ('Website enquiry', 'Referral', 'Conference', 'LinkedIn', 'Outbound', 'Questionnaire')),
  expected_close timestamptz not null,
  created_at timestamptz not null default now(),
  stage_changed_at timestamptz not null default now(),
  -- The website enquiry it was converted from, if any.
  enquiry_id uuid references public.enquiries (id) on delete set null,
  lost_reason text check (char_length(lost_reason) <= 2000),
  inserted_at timestamptz not null default now()
);
create index sales_deals_account_idx on public.sales_deals (account_id);
create index sales_deals_contact_idx on public.sales_deals (contact_id);
create index sales_deals_enquiry_idx on public.sales_deals (enquiry_id);

-- The timeline on accounts and deals: emails, calls, notes, stage moves...
create table public.sales_activities (
  id text primary key check (char_length(id) between 1 and 64),
  type text not null check (type in ('email', 'call', 'meeting', 'note', 'stage', 'questionnaire', 'booking')),
  account_id text not null references public.sales_accounts (id) on delete cascade,
  deal_id text references public.sales_deals (id) on delete set null,
  contact_id text references public.sales_contacts (id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  body text check (char_length(body) <= 20000),
  at timestamptz not null default now(),
  subject text check (char_length(subject) <= 300),
  template_id text references public.sales_templates (id) on delete set null,
  status text check (status in ('sent', 'opened', 'replied')),
  inserted_at timestamptz not null default now()
);
create index sales_activities_account_idx on public.sales_activities (account_id, at desc);
create index sales_activities_deal_idx on public.sales_activities (deal_id);
create index sales_activities_contact_idx on public.sales_activities (contact_id);
create index sales_activities_template_idx on public.sales_activities (template_id);

create table public.sales_tasks (
  id text primary key check (char_length(id) between 1 and 64),
  title text not null check (char_length(title) between 1 and 300),
  due timestamptz not null,
  done boolean not null default false,
  priority text not null default 'normal' check (priority in ('high', 'normal')),
  account_id text references public.sales_accounts (id) on delete cascade,
  deal_id text references public.sales_deals (id) on delete set null,
  inserted_at timestamptz not null default now()
);
create index sales_tasks_account_idx on public.sales_tasks (account_id);
create index sales_tasks_deal_idx on public.sales_tasks (deal_id);

create table public.sales_enrollments (
  id text primary key check (char_length(id) between 1 and 64),
  sequence_id text not null references public.sales_sequences (id) on delete cascade,
  contact_id text not null references public.sales_contacts (id) on delete cascade,
  step integer not null default 0 check (step >= 0),
  status text not null default 'active' check (status in ('active', 'replied', 'finished', 'paused')),
  started_at timestamptz not null default now(),
  inserted_at timestamptz not null default now()
);
create index sales_enrollments_sequence_idx on public.sales_enrollments (sequence_id);
create index sales_enrollments_contact_idx on public.sales_enrollments (contact_id);

create table public.sales_bookings (
  id text primary key check (char_length(id) between 1 and 64),
  account_id text not null references public.sales_accounts (id) on delete cascade,
  contact_id text not null references public.sales_contacts (id) on delete cascade,
  kind text not null check (kind in ('Consultation', 'FEST demo')),
  at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'held', 'no-show')),
  inserted_at timestamptz not null default now()
);
create index sales_bookings_account_idx on public.sales_bookings (account_id);
create index sales_bookings_contact_idx on public.sales_bookings (contact_id);

create table public.sales_questionnaires (
  id text primary key check (char_length(id) between 1 and 64),
  account_id text not null references public.sales_accounts (id) on delete cascade,
  contact_id text not null references public.sales_contacts (id) on delete cascade,
  sent_at timestamptz not null default now(),
  returned_at timestamptz,
  inserted_at timestamptz not null default now()
);
create index sales_questionnaires_account_idx on public.sales_questionnaires (account_id);
create index sales_questionnaires_contact_idx on public.sales_questionnaires (contact_id);

create table public.sales_campaigns (
  id text primary key check (char_length(id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 200),
  channel text not null check (channel in ('Email', 'LinkedIn', 'Conference', 'Website')),
  started_at timestamptz not null default now(),
  reached integer not null default 0 check (reached >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  enquiries integer not null default 0 check (enquiries >= 0),
  deals integer not null default 0 check (deals >= 0),
  inserted_at timestamptz not null default now()
);

-- Platinum admins can read and change everything here; nobody else can see it.
do $$
declare t text;
begin
  foreach t in array array['sales_accounts', 'sales_contacts', 'sales_templates', 'sales_sequences', 'sales_deals', 'sales_activities',
                           'sales_tasks', 'sales_enrollments', 'sales_bookings', 'sales_questionnaires', 'sales_campaigns']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy "Platinum admins manage %s" on public.%I for all to authenticated
         using ((select private.admin_plan()) = ''platinum'')
         with check ((select private.admin_plan()) = ''platinum'')', t, t);
  end loop;
end $$;

-- Starting content: the email templates and outreach sequences (no accounts or deals).
insert into public.sales_templates (id, name, category, subject, body) values
  ('tpl-questionnaire', 'Questionnaire offer', 'Lead magnet', 'A head start on {{account}}''s Near-Term ERA assumptions', 'Hi {{firstName}},

From April 2027, NERC BAL-007-1 requires Balancing Authorities to run Near-Term Energy Reliability Assessments. Most teams we speak with find the hardest part is agreeing the study assumptions: base case, contingency scenarios, fuel survey inputs.

We''ve put together a free Near-Term ERA Assumptions Questionnaire that walks your team through exactly those decisions. Would it be useful if I sent it over for {{account}}?

Best,
{{senderName}}'),
  ('tpl-questionnaire-follow-up', 'Questionnaire follow-up', 'Lead magnet', 'Did the ERA questionnaire help?', 'Hi {{firstName}},

Checking in on the Near-Term ERA Assumptions Questionnaire. If any of the scenario questions raised more questions than answers, that''s normal: they''re the ones we usually work through in a 30-minute technical consultation.

Happy to walk through your answers whenever suits.

{{senderName}}'),
  ('tpl-consultation', 'Consultation invite', 'Meeting', '30 minutes on {{account}}''s BAL-007-1 workflow', 'Hi {{firstName}},

Would a 30-minute technical consultation be useful? We''d review your current Near-Term ERA workflow, where fuel inventory and natural gas constraints come in, and what your team would need to run studies in-house versus with support.

Reply with a couple of times that work, or call us on {{phone}}.

{{senderName}}'),
  ('tpl-deadline', 'Deadline reminder', 'Nurture', '{{daysToDeadline}} days until BAL-007-1 Near-Term ERAs', 'Hi {{firstName}},

There are {{daysToDeadline}} days until Balancing Authorities must run Near-Term ERAs under NERC BAL-007-1.

Unlike traditional capacity studies, Near-Term ERAs check whether there''s enough energy for every hour of the study period, including fuel that depletes over time. FEST was built specifically for that: it tracks on-site oil and coal inventory, models deliveries, and flags potential Energy Emergencies.

If {{account}} is still deciding how to approach it, I''d be glad to help.

{{senderName}}'),
  ('tpl-post-demo', 'Post-demo follow-up', 'Deal', 'FEST next steps for {{account}}', 'Hi {{firstName}},

Thank you for your time on the FEST demo. As promised, a quick recap:

• FEST builds hourly generation dispatches that meet demand and reserves
• It accounts for interface limits, demand response, fuel storage, gas pipeline scarcity and temperature limits
• Results are assessed for potential Energy Emergencies under BAL-007-1

I''ll follow up with package options. Let me know if anyone else on your team should see a walkthrough.

{{senderName}}'),
  ('tpl-proposal', 'Package options', 'Deal', 'FEST package options for {{account}}', 'Hi {{firstName}},

Based on our conversations, here are the three ways teams like {{account}} work with us:

• Basic: one-year FEST license, your SME runs the Near-Term ERAs
• Standard: license plus set-up retainer months to automate your study inputs
• Premium: FernGrid Energy runs your BAL-007-1 Near-Term ERAs for the year

Each includes 10 free hours of support. Happy to talk through which fits best.

{{senderName}}')
on conflict (id) do nothing;

insert into public.sales_sequences (id, name, description, active, steps) values
  ('seq-questionnaire', 'Questionnaire offer', 'Offer the free ERA questionnaire, follow up, then invite to a consultation.', true, '[{"day":0,"kind":"email","templateId":"tpl-questionnaire"},{"day":5,"kind":"email","templateId":"tpl-questionnaire-follow-up"},{"day":9,"kind":"task","title":"Call to offer a consultation"},{"day":12,"kind":"email","templateId":"tpl-consultation"}]'::jsonb),
  ('seq-deadline', 'Deadline countdown', 'For Balancing Authorities who haven''t engaged yet: the April 2027 deadline, then the questionnaire.', true, '[{"day":0,"kind":"email","templateId":"tpl-deadline"},{"day":7,"kind":"email","templateId":"tpl-questionnaire"},{"day":14,"kind":"email","templateId":"tpl-consultation"}]'::jsonb),
  ('seq-post-demo', 'After the FEST demo', 'Recap the demo, check in on questions, then send package options.', false, '[{"day":0,"kind":"email","templateId":"tpl-post-demo"},{"day":3,"kind":"task","title":"Check in on proposal questions"},{"day":7,"kind":"email","templateId":"tpl-proposal"}]'::jsonb)
on conflict (id) do nothing;
