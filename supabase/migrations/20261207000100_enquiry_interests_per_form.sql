-- Forms built in the admin don't have to ask about interests: only the contact
-- form requires at least one. Up to 50 (the most options a form question can have).
alter table public.enquiries drop constraint enquiries_interests_check;
alter table public.enquiries add constraint enquiries_interests_check
  check (cardinality(interests) <= 50 and (form_id <> 'contact' or cardinality(interests) >= 1));
