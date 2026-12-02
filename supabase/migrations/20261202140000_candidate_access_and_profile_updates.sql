-- 1. Access links: let a candidate manage their results on any device.
--    The approval email (and a "send me a link" request) carries a one-off token
--    in the URL fragment. Only its SHA-256 hash is stored; tokens expire.
--    The original device's progress token (diagnostics.progress_token_hash) keeps working.
create table if not exists public.candidate_access_tokens (
  id uuid primary key default gen_random_uuid(),
  diagnostic_id uuid not null references public.diagnostics(id) on delete cascade,
  token_hash text not null unique,
  purpose text not null check (purpose in ('approval_email', 'email_link')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_used_at timestamptz
);
create index if not exists candidate_access_tokens_diagnostic_idx
  on public.candidate_access_tokens (diagnostic_id);

-- 2. Profile updates a candidate asks for (German level for now). A consultant
--    approves before the profile changes, so a self-reported update can never
--    make someone pool-eligible on its own.
create table if not exists public.profile_update_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  diagnostic_id uuid not null references public.diagnostics(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  field text not null check (field in ('german_level')),
  requested_value text not null check (requested_value in ('none', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  certified boolean,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'superseded')),
  reviewed_at timestamptz,
  reviewer_note text
);
create index if not exists profile_update_requests_status_idx
  on public.profile_update_requests (status, created_at);
-- At most one open request per candidate and field.
create unique index if not exists profile_update_requests_one_pending
  on public.profile_update_requests (student_id, field) where status = 'pending';

alter table public.candidate_access_tokens enable row level security;
alter table public.profile_update_requests enable row level security;
drop policy if exists "service role manages candidate_access_tokens" on public.candidate_access_tokens;
create policy "service role manages candidate_access_tokens" on public.candidate_access_tokens
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages profile_update_requests" on public.profile_update_requests;
create policy "service role manages profile_update_requests" on public.profile_update_requests
  for all to service_role using (true) with check (true);
