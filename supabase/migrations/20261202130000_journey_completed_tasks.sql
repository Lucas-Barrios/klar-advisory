-- Results page journey: preparation tasks the candidate ticks themselves
-- (services/journey.py MANUAL_TASKS). Profile-driven tasks are computed, not stored.
alter table public.diagnostics
  add column if not exists completed_tasks text[] not null default '{}'::text[];
