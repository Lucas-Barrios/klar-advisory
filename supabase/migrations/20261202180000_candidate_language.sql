-- Candidate language: the site language the candidate used for the check.
-- Drives the language of candidate emails and of the translated report.
-- Reports are still written and reviewed in English; translations are made
-- only after approval and cached per language.

alter table public.students
  add column if not exists preferred_language text not null default 'en';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'students_preferred_language_allowed'
  ) then
    alter table public.students
      add constraint students_preferred_language_allowed
      check (preferred_language in ('en', 'es', 'de', 'fr', 'pt'));
  end if;
end $$;

alter table public.diagnostics
  add column if not exists report_translations jsonb not null default '{}'::jsonb;

comment on column public.students.preferred_language is
  'Site language at submission (en, es, de, fr, pt). Used for emails and the translated report.';
comment on column public.diagnostics.report_translations is
  'Machine translations of the approved English report, keyed by language code. Made after human approval; the English report stays the reviewed source.';
