-- A follow-up deadline per enquiry, set from the admin inbox ("call back
-- Thursday"). Null means none. The existing Platinum update policy covers it.

alter table public.enquiries add column follow_up_at timestamptz;

-- The inbox sorts and filters by what is due.
create index enquiries_follow_up_idx on public.enquiries (follow_up_at) where follow_up_at is not null;
