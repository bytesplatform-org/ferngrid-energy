-- Move the RLS helper functions out of the API-exposed public schema, so they
-- can't be called as /rest/v1/rpc/... (Supabase security advisor lint 0029).
-- Policies refer to functions by id, so they keep working after the move.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

alter function public.is_admin() set schema private;
alter function public.admin_plan() set schema private;
alter function public.touch_updated_at() set schema private;
