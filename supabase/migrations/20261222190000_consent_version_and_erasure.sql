-- Consent wording version, and erasure of candidates who have a fee record.
-- Apply BEFORE deploying the backend that reads the new column.
-- Safe to run twice. No candidate rows are changed or deleted.

-- 1. Which consent text the candidate agreed to. Null means the first wording,
--    which named fewer fields; employers then see only those fields
--    (services/introductions.py).
alter table public.students
  add column if not exists employer_sharing_consent_version integer;

comment on column public.students.employer_sharing_consent_version is
  'Version of the employer-sharing consent text the candidate accepted. Null: the first text, or no consent.';

-- 2. Deleting a candidate removes their introductions, but fee_events blocked
--    that with "on delete restrict". Keep the fee record (employer, milestone,
--    amount, dates) and drop only its link to the person.
alter table public.fee_events
  alter column introduction_id drop not null;

alter table public.fee_events
  drop constraint if exists fee_events_introduction_id_fkey;

alter table public.fee_events
  add constraint fee_events_introduction_id_fkey
  foreign key (introduction_id) references public.introductions(id) on delete set null;

-- 3. Block the remaining direct-name keys in evaluation examples. "name" stays
--    allowed because the sanitiser writes a placeholder there. "not valid"
--    checks new and changed rows only.
alter table public.evaluation_examples
  drop constraint if exists evaluation_examples_input_payload_no_name_keys;

alter table public.evaluation_examples
  add constraint evaluation_examples_input_payload_no_name_keys
  check (not (input_payload ?| array['full_name', 'student_name'])) not valid;
