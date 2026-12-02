-- Replies sent to an enquiry from the admin panel (through Resend). Kept so the
-- team can see what was already answered. Like the inbox itself, this is for
-- Platinum admins only; the row is written by the signed-in admin who sent it.

create table public.enquiry_replies (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  sent_by uuid default auth.uid() references auth.users (id) on delete set null,
  sent_by_email text check (char_length(sent_by_email) <= 254),
  to_email text not null check (char_length(to_email) between 3 and 254),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 10000),
  -- Resend's id for the sent email (for looking it up in the Resend dashboard).
  resend_id text check (char_length(resend_id) <= 100),
  created_at timestamptz not null default now()
);

create index enquiry_replies_enquiry_idx on public.enquiry_replies (enquiry_id, created_at desc);

alter table public.enquiry_replies enable row level security;

create policy "Platinum admins read enquiry replies" on public.enquiry_replies
  for select to authenticated using ((select private.admin_plan()) = 'platinum');

create policy "Platinum admins log their own replies" on public.enquiry_replies
  for insert to authenticated
  with check ((select private.admin_plan()) = 'platinum' and sent_by = (select auth.uid()));

-- No update policy: a sent email can't be changed. Replies go when their enquiry is deleted (cascade).
