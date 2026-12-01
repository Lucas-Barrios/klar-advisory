-- B2B2C redesign: employers, their Ausbildung places, the candidate pipeline and
-- the employer fee ledger. Additive and idempotent: existing tables keep their
-- names (public.students is the candidate profile table) and existing rows keep
-- working. Candidates are never charged; only employers carry fee events
-- (§ 296a SGB III: Ausbildung placement fees may only be charged to employers).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Candidate profile additions (public.students)
-- ---------------------------------------------------------------------------
alter table public.students
  add column if not exists employer_sharing_consent boolean not null default false,
  add column if not exists employer_sharing_consent_at timestamptz,
  add column if not exists trade_interests text[] not null default '{}'::text[],
  add column if not exists has_school_leaving_certificate boolean,
  add column if not exists german_course_enrolled boolean;

comment on column public.students.employer_sharing_consent is
  'Separate, optional GDPR Art 6(1)(a) consent to show a pseudonymised profile to vetted employers. Without it a candidate never enters the employer pool.';
comment on column public.students.trade_interests is
  'Occupation clusters the candidate wants to train in (hospitality, skilled_trades, logistics, care, other).';

-- Columns the candidate result page historically read; created here so fresh
-- environments match production. Candidate features are now free, so new rows
-- default to unlocked.
alter table public.diagnostics
  add column if not exists matches_unlocked boolean not null default true,
  add column if not exists documents_unlocked boolean not null default true;

-- ---------------------------------------------------------------------------
-- Employers (the paying side)
-- ---------------------------------------------------------------------------
create table if not exists public.employers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  legal_name text not null check (char_length(legal_name) between 1 and 200),
  contact_name text,
  contact_email text,
  city text,
  plz text,
  sector text not null default 'other'
    check (sector in ('hospitality', 'skilled_trades', 'logistics', 'care', 'other')),
  headcount_band text
    check (headcount_band is null or headcount_band in ('1-19', '20-99', '100-499', '500+')),
  status text not null default 'prospect'
    check (status in ('prospect', 'loi', 'active', 'paused')),
  -- Fee per milestone in euro cents. Deterministic; applied by backend code.
  fee_schedule jsonb not null default
    '{"contract_signed": 100000, "started": 250000, "probation_passed": 100000}'::jsonb,
  notes text
);

create table if not exists public.employer_access_tokens (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  employer_id uuid not null references public.employers(id) on delete cascade,
  token_hash text not null unique,
  label text,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz
);

comment on table public.employer_access_tokens is
  'SHA-256 hashes of employer invite tokens. The raw token is shown once to the admin and never stored.';

-- ---------------------------------------------------------------------------
-- Training places offered by employers
-- ---------------------------------------------------------------------------
create table if not exists public.training_positions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  employer_id uuid not null references public.employers(id) on delete cascade,
  beruf text not null check (char_length(beruf) between 1 and 200),
  trade_cluster text not null
    check (trade_cluster in ('hospitality', 'skilled_trades', 'logistics', 'care', 'other')),
  city text,
  plz text,
  start_date date,
  seats integer not null default 1 check (seats between 1 and 100),
  min_german_level text not null default 'B1'
    check (min_german_level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  monthly_allowance_eur integer check (monthly_allowance_eur is null or monthly_allowance_eur >= 0),
  description text,
  status text not null default 'open'
    check (status in ('open', 'filled', 'closed'))
);

-- ---------------------------------------------------------------------------
-- Introductions: one candidate proposed for one position, tracked to placement
-- ---------------------------------------------------------------------------
create table if not exists public.introductions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  position_id uuid not null references public.training_positions(id) on delete cascade,
  employer_id uuid not null references public.employers(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  diagnostic_id uuid references public.diagnostics(id) on delete set null,
  status text not null default 'proposed'
    check (status in (
      'proposed', 'shared', 'interested', 'declined', 'interviewing',
      'contract_signed', 'visa_granted', 'started', 'probation_passed', 'closed'
    )),
  match_score integer check (match_score is null or match_score between 0 and 100),
  match_reasons jsonb not null default '[]'::jsonb,
  consultant_note text,
  employer_note text,
  closed_reason text,
  shared_at timestamptz,
  employer_decision_at timestamptz,
  contract_signed_at timestamptz,
  visa_granted_at timestamptz,
  started_at timestamptz,
  probation_passed_at timestamptz,
  unique (position_id, student_id)
);

-- ---------------------------------------------------------------------------
-- Employer fee ledger (never candidates)
-- ---------------------------------------------------------------------------
create table if not exists public.fee_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  introduction_id uuid not null references public.introductions(id) on delete restrict,
  employer_id uuid not null references public.employers(id) on delete restrict,
  milestone text not null
    check (milestone in ('contract_signed', 'started', 'probation_passed')),
  amount_eur_cents integer not null check (amount_eur_cents >= 0),
  status text not null default 'due'
    check (status in ('due', 'invoiced', 'paid', 'waived')),
  invoiced_at timestamptz,
  paid_at timestamptz,
  unique (introduction_id, milestone)
);

alter table public.audit_log
  add column if not exists employer_id uuid references public.employers(id) on delete set null,
  add column if not exists introduction_id uuid references public.introductions(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists training_positions_employer_idx on public.training_positions (employer_id, status);
create index if not exists introductions_employer_status_idx on public.introductions (employer_id, status);
create index if not exists introductions_student_idx on public.introductions (student_id);
create index if not exists fee_events_employer_status_idx on public.fee_events (employer_id, status);
create index if not exists students_pool_idx on public.students (employer_sharing_consent) where employer_sharing_consent;

-- ---------------------------------------------------------------------------
-- Row level security: backend-only access through the service role
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['employers', 'employer_access_tokens', 'training_positions', 'introductions', 'fee_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    execute format('drop policy if exists "service role manages %s" on public.%I', t, t);
    execute format(
      'create policy "service role manages %s" on public.%I for all to service_role using (true) with check (true)',
      t, t
    );
  end loop;
end $$;

-- Security fix: AI match results (linked to candidate diagnostics) were readable
-- with the public anon key. The backend reads them with the service role.
drop policy if exists "anon_read_matches" on public.ausbildung_matches;
revoke all on table public.ausbildung_matches from anon, authenticated;
