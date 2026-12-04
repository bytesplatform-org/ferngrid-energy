-- Bulk email from Sales → Marketing (Platinum only, like the rest of Sales).
--   * email_subscribers: people who signed up through a form (a "keep me
--     updated" box, or a campaign sign-up form), were added by hand or imported.
--     `lists` names the campaigns / lists they joined.
--   * email_unsubscribes: addresses that must never get bulk email again
--     (from the unsubscribe link in every bulk email, or set by an admin).
--   * email_broadcasts / email_broadcast_recipients: each bulk send and its
--     queue. Resend's free plan sends 100 emails a day, so recipients wait
--     as "queued" until the next batch (a daily cron, or "Send next batch").
--   * forms.signup: whether a form adds people to a list.

create table public.email_subscribers (
  email text primary key check (email = lower(email) and char_length(email) between 3 and 254),
  first_name text not null default '' check (char_length(first_name) <= 100),
  last_name text not null default '' check (char_length(last_name) <= 100),
  company text not null default '' check (char_length(company) <= 200),
  lists text[] not null default '{}' check (cardinality(lists) <= 50),
  source text not null default 'manual' check (source in ('form', 'import', 'manual')),
  form_id text check (char_length(form_id) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger email_subscribers_touch before update on public.email_subscribers
  for each row execute function private.touch_updated_at();

create table public.email_broadcasts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 20000),
  filters jsonb not null default '{}'::jsonb check (jsonb_typeof(filters) = 'object'),
  campaign_id text references public.sales_campaigns (id) on delete set null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'cancelled')),
  total integer not null default 0 check (total >= 0),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_by_email text check (char_length(created_by_email) <= 254),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index email_broadcasts_created_idx on public.email_broadcasts (created_at desc);
create index email_broadcasts_campaign_idx on public.email_broadcasts (campaign_id);

create table public.email_unsubscribes (
  email text primary key check (email = lower(email) and char_length(email) between 3 and 254),
  unsubscribed_at timestamptz not null default now(),
  broadcast_id uuid references public.email_broadcasts (id) on delete set null,
  reason text not null default '' check (char_length(reason) <= 500)
);
create index email_unsubscribes_broadcast_idx on public.email_unsubscribes (broadcast_id);

create table public.email_broadcast_recipients (
  broadcast_id uuid not null references public.email_broadcasts (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254),
  first_name text not null default '' check (char_length(first_name) <= 100),
  last_name text not null default '' check (char_length(last_name) <= 100),
  company text not null default '' check (char_length(company) <= 200),
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  resend_id text check (char_length(resend_id) <= 100),
  error text check (char_length(error) <= 500),
  sent_at timestamptz,
  primary key (broadcast_id, email)
);
create index email_broadcast_recipients_queue_idx on public.email_broadcast_recipients (status, broadcast_id);
create index email_broadcast_recipients_sent_idx on public.email_broadcast_recipients (sent_at) where sent_at is not null;
create index email_broadcast_recipients_email_idx on public.email_broadcast_recipients (email);

alter table public.forms
  add column signup jsonb not null default '{}'::jsonb check (jsonb_typeof(signup) = 'object');

-- ---------------------------------------------------------------------------
-- Row Level Security: Platinum admins only. The website (sign-ups,
-- unsubscribes) and the daily cron use the service role on the server.
-- ---------------------------------------------------------------------------
alter table public.email_subscribers enable row level security;
alter table public.email_unsubscribes enable row level security;
alter table public.email_broadcasts enable row level security;
alter table public.email_broadcast_recipients enable row level security;

revoke all on public.email_subscribers, public.email_unsubscribes, public.email_broadcasts,
  public.email_broadcast_recipients from anon, authenticated;
grant select, insert, update, delete on public.email_subscribers, public.email_unsubscribes,
  public.email_broadcasts, public.email_broadcast_recipients to authenticated;

do $$
declare t text;
begin
  foreach t in array array['email_subscribers', 'email_unsubscribes', 'email_broadcasts', 'email_broadcast_recipients'] loop
    execute format(
      'create policy "Platinum admins manage %s" on public.%I for all to authenticated '
      'using ((select private.admin_plan()) = ''platinum'') with check ((select private.admin_plan()) = ''platinum'')',
      t, t);
  end loop;
end $$;
