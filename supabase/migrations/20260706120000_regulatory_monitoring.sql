-- Regulatory monitoring tables used by services/regulatory_monitor.py and
-- routers/regulatory.py. They existed in the original Supabase project but were
-- created by hand and never captured as a migration; reconstructed from the
-- code's reads and writes when the database was moved (Dec 2026).

create extension if not exists pgcrypto;

create table if not exists public.tracked_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null,
  pathway_tag text not null,
  active boolean not null default true,
  last_content_hash text,
  last_checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.regulatory_changes (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.tracked_sources(id) on delete set null,
  detected_at timestamptz not null default now(),
  diff_text text,
  is_material boolean,
  summary text,
  pathway_tag text,
  review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz
);

create index if not exists regulatory_changes_status_detected_idx
  on public.regulatory_changes (review_status, detected_at desc);

create table if not exists public.alerts_sent (
  id uuid primary key default gen_random_uuid(),
  change_id uuid references public.regulatory_changes(id) on delete cascade,
  diagnostic_id uuid references public.diagnostics(id) on delete cascade,
  sent_at timestamptz not null default now(),
  request_id text
);

-- Service role only, like the rest of the schema.
alter table public.tracked_sources enable row level security;
alter table public.regulatory_changes enable row level security;
alter table public.alerts_sent enable row level security;
