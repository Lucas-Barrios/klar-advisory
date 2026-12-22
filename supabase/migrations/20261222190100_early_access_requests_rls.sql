-- Row-level security for the early-access sign-ups table, as on the other
-- tables with personal data. Only the API (service role) reads or writes it.
-- Already run in production on 22 December 2026 through the SQL editor.
-- Safe to run again. Changes no rows.
alter table public.early_access_requests enable row level security;

revoke all on table public.early_access_requests from anon, authenticated;

grant select, insert, update, delete on table public.early_access_requests to service_role;
