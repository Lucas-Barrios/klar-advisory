# Sensitive Data Inventory
## Klar · Germany Readiness Diagnostic Platform
### Prepared: June 2026 · Source of truth for ITEM 3 API audit and storage decisions

This document supersedes the data element table in `gdpr_documentation.md §2.2`. Any conflict between this inventory and that document should be resolved in favour of this file.

---

> **Updated 2 December 2026** for the employer side of Klar (B2B2C), intake v2, candidate
> languages and the move to Supabase project `lqcegsaljklthkdfansf` (eu-west-1). New: rows in
> tables 1 and 2, sections 11 to 15, findings F-3 to F-5.
>
> **Rechecked 22 December 2026** against the code and migration files on `main`; corrected where
> they disagreed, and findings F-6 and F-7 and section 16 added. "RLS" below means what the migration files
> create. Production itself was not read for this recheck. Statements about it (section 13, F-4,
> the Render settings in section 9) are as recorded on 2 December.

## How to Read This Table

| Column | Meaning |
|---|---|
| Field | Column name as it exists in Postgres |
| Table / Location | Supabase table or intake form step |
| Classification | PII = directly identifies an individual; Sensitive PII = financial/nationality/health data attracting heightened GDPR protection; Non-personal = no individual linkage |
| Displayed in | Which views or API responses expose this field |
| Protection status | Current technical controls in place |

"Admin dashboard" means the admin API returns the field (it selects every column of `students`
and `diagnostics`), whether or not a screen shows it. "AI prompt" means it is sent to Anthropic.

---

## 1. `students` Table

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `id` (uuid) | students | Non-personal | Admin dashboard (ID only), API responses (as student_id foreign key) | RLS service_role only |
| `created_at` | students | Non-personal | Admin dashboard | RLS service_role only |
| `name` | students · intake form | **PII** (direct identifier) | Admin dashboard (full); **public results endpoint and page (full name, once approved)**; AI prompt; employer card, approval email and consultant email (first name only); n8n webhook (only if configured) | RLS; redacted in LangSmith traces; redacted in review entries in `audit_log`; **not redacted in `diagnostics.reviewer_notes`, see F-1**; see F-7 for the public endpoint |
| `full_name` | students | **PII** (compatibility alias for `name`) | Same as `name` | Same as `name` |
| `email` | students · intake form | **PII** (direct identifier, contact) | Admin dashboard (full); recipient of candidate emails (Resend); n8n webhook (only if configured); not fetched by the public result endpoint; not in AI prompts | RLS; redacted in review entries in `audit_log`; masked in logs |
| `country` | students · intake form | **Sensitive PII** (nationality indicator per GDPR recital 30) | Admin dashboard, consultant review email, **employer card** (if consented), AI prompt | RLS; transmitted to Anthropic under SCC |
| `age` | students · intake form (optional) | **PII** | Admin dashboard, **employer card** (if consented), AI prompt | RLS |
| `pathway` | students (the current form always sends `ausbildung`) | Non-personal (categorical choice) | Admin dashboard, public result, consultant review email, AI prompt, n8n webhook (only if configured) | RLS |
| `german_level` | students · intake form | **PII** (language proficiency, quasi-identifier in combination) | Admin dashboard, consultant review email, **employer card** (if consented), AI prompt | RLS |
| `english_level` | students (not asked by the current form) | **PII** (language proficiency) | Admin dashboard, **employer card** (if consented), AI prompt | RLS |
| `education_level` | students · intake form | **PII** (education level per GDPR recital 30) | Admin dashboard, **employer card** (if consented), AI prompt | RLS |
| `field_of_study` | students (always an empty string from the current form) | **PII** | Admin dashboard, **employer card** (if consented), AI prompt | RLS |
| `work_experience_years` | students · intake form | **PII** | Admin dashboard, **employer card** (if consented), AI prompt | RLS |
| `timeline` | students · intake form | Non-personal (planning preference) | Admin dashboard, **employer card** (if consented), matching rules, AI prompt | RLS |
| `financial_situation` | students · intake form | **Sensitive PII** (financial capacity — borderline special category, GDPR recital 30) | Admin dashboard, AI prompt; **never returned by public endpoint or shown to employers** | RLS; not logged; redacted in LangSmith traces; transmitted to Anthropic under SCC |
| `current_location` | students · intake form (hidden, always empty string in current frontend) | **PII** | Admin dashboard, AI prompt | RLS; redacted in LangSmith traces |
| `additional_info` | students · intake form (hidden, always empty string in current frontend) | **PII** (free-text — may contain incidental PII including health, family, visa status) | Admin dashboard | RLS; **if re-enabled in frontend: must be screened for special-category data** |
| `consent_given` | students | Non-personal (compliance flag) | Admin dashboard | RLS; added by migration 20260618120000 |
| `consent_timestamp` | students | Non-personal (compliance timestamp) | Admin dashboard | RLS; added by migration 20260618120000 |
| `intake_version` | students | Non-personal | Admin dashboard | RLS |
| `target_occupation` | students · intake v2 | **PII** (career choice; slug from `trades`) | Admin dashboard, consultant review email and AI prompt (both as occupation name) | RLS |
| `trade_interests` | students | **PII** (occupation clusters) | Admin dashboard, pipeline admin, **employer card** (if consented), matching rules | RLS |
| `german_certified` | students · intake v2 | **PII** (self-reported certificate) | Admin dashboard, AI prompt | RLS |
| `german_course_enrolled` | students | **PII** | Admin dashboard, **employer card** (if consented), AI prompt | RLS |
| `has_school_leaving_certificate` | students | **PII** (education) | Admin dashboard, pipeline admin, AI prompt | RLS |
| `region_flexibility` | students · intake v2 | **PII** (location preference) | Admin dashboard | RLS; stored only, no rule reads it |
| `driving_licence` | students · intake v2 (asked for driver occupations only) | **PII** | Admin dashboard | RLS; stored only, no rule reads it |
| `passport_valid` | students · intake v2 | **PII**, sensitive-adjacent (travel-document status; not immigration status) | Admin dashboard, AI prompt; **never shown to employers** | RLS |
| `preferred_language` | students | Non-personal (site language) | Admin dashboard, consultant review email; selects email and report language | RLS; check constraint en/es/de/fr/pt |
| `employer_sharing_consent` | students | Non-personal (compliance flag; GDPR Art. 6(1)(a)) | Admin dashboard, pipeline admin, public result endpoint, pending and results page toggle | RLS; withdrawing it hides the employer card immediately and closes introductions that have not reached a contract |
| `employer_sharing_consent_at` | students | Non-personal (compliance timestamp) | Admin dashboard | RLS |
| `ai_status` | students | Non-personal (`diagnostic_failed` or null) | Admin dashboard | RLS |

---

## 2. `diagnostics` Table

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `id` (uuid) | diagnostics | Non-personal | Admin dashboard, public result page, student-facing URLs | RLS service_role only |
| `created_at` | diagnostics | Non-personal | Admin dashboard | RLS |
| `student_id` | diagnostics | **PII** (foreign key — links to full student record) | Admin dashboard | RLS; cascade delete wired |
| `overall_score` | diagnostics | **PII** (AI profiling output about an individual) | Admin dashboard, public result page | RLS; public only after human approval |
| `language_score` | diagnostics | **PII** (dimension score) | Admin dashboard, public result page | Same |
| `education_score` | diagnostics | **PII** | Admin dashboard, public result page | Same |
| `pathway_fit_score` | diagnostics | **PII** | Admin dashboard, public result page | Same |
| `timeline_score` | diagnostics | **PII** | Admin dashboard, public result page | Same |
| `financial_score` | diagnostics | **Sensitive PII** (derived from financial_situation) | Admin dashboard, public result page | Same |
| `documentation_score` | diagnostics | **PII** | Admin dashboard, public result page | Same |
| `summary` | diagnostics | **PII** (AI-generated text referencing student by first name) | Admin dashboard, public result page | Approved by human before public delivery |
| `next_step_message` | diagnostics | **PII** (personalised AI text with first name) | Admin dashboard, public result page | Same |
| `roadmap` | diagnostics | **PII** (personalised JSONB) | Admin dashboard, public result page | Same |
| `recommendations` | diagnostics | **PII** (personalised to profile) | Admin dashboard, public result page | Same |
| `raw_output` | diagnostics | **PII** (full AI response — includes AI echo of student first name in text) | **Admin dashboard only** (via students(\*) join) — **NOT returned by public endpoint** | RLS; not exposed publicly; stored for audit/debug |
| `status` | diagnostics | Non-personal | Admin dashboard, public result page | RLS |
| `reviewer_notes` | diagnostics | **PII risk** — stored raw (not redacted); may contain student name/email if reviewer typed them | Admin dashboard only | **Finding F-1: stored unredacted — see below** |
| `reviewer_decision` | diagnostics | Non-personal | Admin dashboard | RLS |
| `reviewer_correction_notes` | diagnostics | **PII risk** — stored raw (not redacted); falls back to a copy of `reviewer_notes` | Admin dashboard only | **Finding F-1** |
| `reviewer_confidence` | diagnostics | Non-personal | Admin dashboard | RLS |
| `rejection_reason` | diagnostics | **PII risk** — stored raw (not redacted) | Admin dashboard only | **Finding F-1** |
| `review_duration_seconds` | diagnostics | Non-personal | Admin dashboard (TCO) | RLS |
| `reviewed_at` | diagnostics | Non-personal | Admin dashboard | RLS |
| `completed_steps` | diagnostics | Non-personal (UI progress) | Public result page | RLS |
| `progress_token_hash` | diagnostics | Non-personal (SHA-256 hash) | Admin API only (returned because it selects every column); never public | RLS |
| `diagnostic_prompt_version` | diagnostics | Non-personal | Admin evaluation | RLS |
| `diagnostic_rubric_version` | diagnostics | Non-personal | Admin evaluation | RLS |
| `matches_unlocked` | diagnostics | Non-personal | Admin dashboard; the public endpoint always returns `true` and ignores the column | RLS |
| `documents_unlocked` | diagnostics | Non-personal | Admin dashboard; the public endpoint always returns `true` and ignores the column | RLS |
| `consultation_booked` | diagnostics | Non-personal | Admin dashboard | RLS |
| `consultation_booked_at` | diagnostics | Non-personal | Admin dashboard | RLS |
| `report_translations` | diagnostics | **PII** (machine translations of the approved summary, plan and recommendations; may echo the first name) | Public results page and tracker, in the candidate's language | RLS; made only after human approval; translation traces redacted (`redact_trace_inputs`) |
| `ai_model` | diagnostics | Non-personal (model identifier) | Admin dashboard | RLS |

---

## 3. `audit_log` Table

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `id` | audit_log | Non-personal | No admin screen; Supabase only | RLS service_role only |
| `created_at` | audit_log | Non-personal | No admin screen; Supabase only | RLS |
| `diagnostic_id` | audit_log | **PII** (indirect — links chain to student) | No admin screen; Supabase only | RLS; `ON DELETE SET NULL`: the row survives candidate erasure but loses this link. `docs/06` says the ID is retained, which the schema does not do |
| `action` | audit_log | Non-personal | No admin screen; Supabase only | RLS |
| `actor` | audit_log | Non-personal | No admin screen; Supabase only | RLS |
| `details` (JSONB) | audit_log | **PII risk**: review notes, rejection reason and correction notes pass through `redact_sensitive_text` with the candidate's name and email. **Introduction notes get the email and phone patterns only, so a name typed there is stored** | Read by the TCO fallback and the alert cooldown; otherwise Supabase only | RLS; redaction applied at insert time |
| `request_id`, `employer_id`, `introduction_id` | audit_log | Non-personal on their own; `introduction_id` links to a candidate | Supabase only | RLS; both foreign keys `ON DELETE SET NULL` |

---

## 4. `ausbildung_matches` Table

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `id` | ausbildung_matches | Non-personal | Admin, public matches endpoint | RLS |
| `created_at` | ausbildung_matches | Non-personal | Admin | RLS |
| `diagnostic_id` | ausbildung_matches | **PII** (indirect) | Admin, public matches endpoint | RLS |
| `matched_positions` | ausbildung_matches | **PII** (public job data from the BA API plus AI text on how each listing fits this candidate) | Admin, public matches endpoint (free, once the report is approved) | RLS |
| `reasoning_summary` | ausbildung_matches | **PII** (AI text referencing student's profile characteristics) | Admin, **public matches endpoint and page** (once the report is approved) | RLS; no login, anyone with the link can read it (F-7) |
| `status` | ausbildung_matches | Non-personal | Admin, public matches endpoint | RLS |
| `reviewed_at` | ausbildung_matches | Non-personal | Admin, public matches endpoint | RLS |
| `match_prompt_version` | ausbildung_matches | Non-personal | Admin, public matches endpoint | RLS |

---

## 5. `ausbildung_positions` Table

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| All fields | ausbildung_positions | Non-personal (public BA API data: employer name, job title, location) | Admin positions cache, public matches response | RLS with anon read allowed — no student PII |

---

## 6. `ai_usage_events` Table

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `id`, `created_at`, `provider`, `model`, `request_type` | ai_usage_events | Non-personal | Admin TCO | RLS service_role only |
| `diagnostic_id` | ai_usage_events | **PII** (indirect — links to student) | Admin TCO (aggregated) | RLS; `ON DELETE SET NULL` |
| `student_id` | ai_usage_events | **PII** (indirect) | Admin TCO (aggregated) | RLS; `ON DELETE SET NULL` |
| `input_tokens`, `output_tokens`, `total_tokens`, `estimated_cost`, `latency_ms`, `success`, `error_type`, `request_id` | ai_usage_events | Non-personal | Admin TCO | RLS |
| `details` (JSONB) | ai_usage_events | Non-personal — DB constraint `ai_usage_events_details_no_pii_keys` blocks insert of PII keys | Admin TCO | RLS; enforced at DB level |

---

## 7. Evaluation Tables (`evaluation_datasets`, `evaluation_examples`, `evaluation_runs`, `evaluation_results`, `evaluation_experiments`, `evaluation_comparisons`)

| Field | Table / Location | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| All other fields | evaluation_* | Non-personal, except `evaluation_results.diagnostic_id`, which links to a candidate's report (`ON DELETE SET NULL`), and free-text notes | Admin evaluation | RLS service_role only |
| `input_payload` | evaluation_examples | **PII** (pseudonymised, not anonymous): examples can be built from a real report and keep country, age, languages, education, experience, timeline, financial situation and location. `sanitize_evaluation_payload()` keeps only an allow-list and sets a placeholder name | Admin evaluation | RLS; allow-list in code plus a partial DB constraint, see F-2 |

---

## 8. Intake Form (Frontend)

The current form (`frontend/app/diagnostic/page.tsx`, intake v2) covers Ausbildung only. The first
answers go to `POST /api/intake/precheck`, which stores nothing and takes no name or email.
Everything is submitted together at the end to `POST /api/diagnostic/`.

| Question | Field ID | Classification | Sent to |
|---|---|---|---|
| Country and age | `country`, `age` | Sensitive PII / PII | Precheck (age only); `students`; AI prompt |
| School-leaving certificate | `has_school_leaving_certificate` | PII | Precheck; `students`; AI prompt |
| German level, and whether it is certified | `german_level`, `german_certified` | PII | Precheck; `students`; AI prompt |
| Occupation | `target_occupation`, `trade_interests` | PII | Precheck (occupation); `students`; AI prompt (occupation name) |
| Start | `timeline` | Non-personal | `students`; AI prompt |
| German course | `german_course_enrolled` | PII | `students`; AI prompt |
| Driving licence (driver occupations only) | `driving_licence` | PII | `students` |
| Region | `region_flexibility` | PII | `students` |
| Passport | `passport_valid` | PII | `students`; AI prompt |
| Money | `financial_situation` | Sensitive PII | `students`; AI prompt |
| Education and experience | `education_level`, `work_experience_years` | PII | `students`; AI prompt |
| Contact | `name`, `email` | PII | `students`; AI prompt (name only) |
| Consent checkbox | `consent_given`, `consent_timestamp` | Non-personal (compliance flag) | `students`; the API rejects the submission if false |
| Not asked, sent as fixed values | `pathway` = `ausbildung`; `field_of_study`, `current_location`, `additional_info` empty; `employer_sharing_consent` = false | n/a | `students` |

Employer sharing is a separate choice on the pending and results pages, not in this form.
People who want university or a work visa can leave `email`, `pathway` and `country` on a waitlist
instead (section 14).

---

## 9. Outbound Notifications

All email is sent through Resend (`services/mailer.py`), by default from
`hello@klaradvisory.de`. The approval email log line masks the address (`mask_email_for_log`).

| Message | Recipient | Personal data sent | Classification |
|---|---|---|---|
| "Report waiting for review" | Consultant (`CONSULTANT_EMAIL`) | First name, country, pathway, occupation, German level, draft score, preferred language, report ID, review link. **No email address or surname.** | PII |
| Approval email | The candidate | First name and the link to their results | PII |
| Regulatory update email | Every candidate whose pathway matches the rule change | Summary of the rule change; no name and no results link | PII (recipient address) |
| Operational alerts | `ALERT_EMAIL_TO` | Error counts and cost figures; no candidate data | Non-personal |
| Optional n8n webhook (`N8N_WEBHOOK_URL`, only if set) | The configured n8n workflow | `diagnostic_id`, `student_name`, `student_email`, `pathway`, `review_url` | PII, including full name and email; the code does not enforce HTTPS |

`N8N_APPROVAL_WEBHOOK_URL` is no longer read by the code; approval goes out as the email above.
The n8n webhook is optional. As recorded on 2 December 2026 (not rechecked), `N8N_WEBHOOK_URL` was
removed from Render because it pointed at a host that no longer resolved, and
`N8N_APPROVAL_WEBHOOK_URL` is still set there although nothing reads it.

---

## 10. Storage Encryption Note

**Supabase encryption at rest:** All Supabase databases (including the production klar-advisory project `lqcegsaljklthkdfansf`, region `eu-west-1`, Ireland; it replaced `uculdafqcybipgmobkjz` in December 2026) are encrypted at rest using **AES-256** at the infrastructure level. This applies to all Supabase plans (Free, Pro, Team, Enterprise) and is implemented at the cloud storage layer (AWS EBS/RDS). This is confirmed in Supabase's security documentation and does not require application-level configuration.

**Conclusion:** Infrastructure-level AES-256 encryption at rest is confirmed active. Field-level encryption is **not required** for the current data classification — no health data or biometric data is stored. The highest-classification fields (financial_situation, country/nationality) are covered by the infrastructure encryption and by RLS on `students`.

**What is not encrypted at the application layer:** The `raw_output` field in `diagnostics` stores the full AI inference response. If this field is queried in a database breach scenario, the content may reference student first names (the AI echoes them in generated text). This is covered by AES-256 at rest and by RLS — no additional control is needed at current scale.

---

## 11. Employer Side: `employers`, `employer_access_tokens`, `training_positions`

| Field | Table | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `legal_name`, `city`, `plz`, `sector`, `headcount_band`, `status`, `fee_schedule` | employers | Non-personal (company data) | Pipeline admin; employer portal (own record, without `plz` and `headcount_band`) | RLS service_role only |
| `contact_name` | employers | **PII** (employee of the company) | Pipeline admin; employer portal (own record) | RLS |
| `contact_email` | employers | **PII** (business contact) | Pipeline admin only; **not** in `EMPLOYER_PUBLIC_FIELDS` | RLS |
| `notes` | employers | Free text; may contain PII | Pipeline admin only | RLS; same caution as F-1 |
| `token_hash`, `label`, `expires_at`, `last_used_at`, `revoked_at` | employer_access_tokens | Non-personal (credential metadata) | No list view; the token ID and expiry are returned once, when the link is created | RLS; **only the SHA-256 hash is stored**, the raw invite link is shown once |
| `beruf`, `trade_cluster`, `city`, `plz`, `start_date`, `seats`, `min_german_level`, `monthly_allowance_eur`, `description`, `status` | training_positions | Non-personal (job data) | Pipeline admin, employer portal, matching rules | RLS |

---

## 12. Introductions and Fees: `introductions`, `fee_events`

`introductions` links one candidate to one employer position. It is the record of personal data being shared with a third party.

| Field | Table | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `student_id`, `diagnostic_id` | introductions | **PII** (links a candidate to an employer) | Pipeline admin | RLS; cascades on candidate deletion, **unless a fee event exists (F-6)** |
| `status` and milestone timestamps (`shared_at`, `employer_decision_at`, `contract_signed_at`, `visa_granted_at`, `started_at`, `probation_passed_at`) | introductions | **PII** (employment outcome of an identifiable candidate) | Pipeline admin; employer portal (own introductions: `status` and `shared_at` only) | RLS |
| `match_score`, `match_reasons` | introductions | **PII** (derived assessment) | Pipeline admin, employer card | RLS; rule-based reason codes, not model output |
| `consultant_note`, `employer_note` | introductions | Free text; may contain PII | Pipeline admin, employer card | RLS; stored raw, same caution as F-1. **The employer reads the consultant's note** |
| `closed_reason` | introductions | Free text; may contain PII | Pipeline admin | RLS |
| `milestone`, `amount_eur_cents`, `status`, `invoiced_at`, `paid_at` | fee_events | Non-personal (B2B invoicing; links to an introduction) | Pipeline admin | RLS; `on delete restrict`: an introduction with a fee event cannot be deleted (F-6) |

**What an employer sees on a candidate card** (`services/introductions.employer_candidate_card`, only while `employer_sharing_consent` is true): first name, country, age, German level, German course enrolment, English level, education level, field of study, years of work experience, trade interests, timeline, readiness scores (not the financial one), review date, match score and reasons, and the consultant's and employer's notes. **Never** surname, email, financial situation, passport status or free-text intake answers. See F-3 for the consent wording.

---

## 13. Candidate Tokens and Profile Updates (no migration on `main`, see F-4)

As recorded from production on 2 December 2026. The definitions match an unmerged migration on `b2b2c-redesign`.

| Field | Table | Classification | Displayed in | Protection status |
|---|---|---|---|---|
| `diagnostic_id`, `token_hash`, `purpose`, `expires_at`, `last_used_at` | candidate_access_tokens | Non-personal (credential metadata, linked to a report) | Not used by the code on `main` | RLS on; cascades on report deletion |
| `student_id`, `diagnostic_id`, `field`, `requested_value`, `certified`, `status`, `reviewed_at`, `reviewer_note` | profile_update_requests | **PII** (`requested_value` holds a new value for a candidate field) | Not used by the code on `main` | RLS on; cascades on candidate deletion |

---

## 14. `early_access_requests` Table

| Field | Classification | Displayed in | Protection status |
|---|---|---|---|
| `name` | **PII** (empty for waitlist sign-ups from the intake form) | Supabase only (no admin view) | Written by `POST /api/early-access`; database protection not verified in this recheck |
| `email` | **PII** (contact) | Supabase only | Same |
| `country` | **Sensitive PII** (nationality indicator, as `students.country`) | Supabase only | Same |
| `pathway`, `blocker`, `source` | PII in combination; `blocker` is free text | Supabase only | Same |

---

## 15. Regulatory Monitoring: `tracked_sources`, `regulatory_changes`, `alerts_sent`

`tracked_sources` and `regulatory_changes` hold public government pages and their diffs: **non-personal**. `alerts_sent` records which report was emailed about which change (`diagnostic_id`, `sent_at`): **PII by linkage**; RLS on, cascades on report deletion.

---

## 16. `trades` Table

Occupations offered in the intake form, with labels, minimum German level and demand rank: **non-personal**. RLS service_role only; served publicly by `GET /api/intake/trades`.

---

## Findings

### F-1: Reviewer Notes Stored Unredacted in `diagnostics` Table

**Status:** ⚠️ Known risk, documented

**Detail:** `diagnostics.reviewer_notes`, `diagnostics.reviewer_correction_notes`, and `diagnostics.rejection_reason` are written by the consultant during review and stored raw in the `diagnostics` table. The `audit_log` insert uses redacted versions (via `redact_sensitive_text`), but the raw values persist in `diagnostics`. If a reviewer accidentally includes a student's name or email in their notes, it remains in `diagnostics.reviewer_notes` unredacted.

**Scope:** Admin-only access (service_role key + `ADMIN_API_TOKEN` bearer token). No public exposure path.

**Recommended action:** Add a UX note in the admin dashboard instructing reviewers not to include student names or emails in notes. Optionally apply `redact_sensitive_text` before writing to `diagnostics` as well — this would be a breaking change to the admin review view (notes would appear redacted to the same reviewer who wrote them). A practical middle ground: apply redaction only at export/audit time, not at write time.

---

### F-2: The PII Constraint on `evaluation_examples.input_payload` Is Partial

**Status:** ⚠️ Low; corrected 22 December 2026 (this finding used to say there was no constraint)

**Detail:** Migration `20260616163556` does add a CHECK constraint, `evaluation_examples_input_payload_no_direct_pii_keys`. It blocks the top-level keys `email`, `student_email`, `raw_output`, `prompt`, `raw_prompt` and `additional_info`. It does not block `name`, `full_name` or `student_name`, and it does not look inside nested objects. Code that bypasses `sanitize_evaluation_payload()` could still store a name.

**Recommended action:** Extend the constraint to `full_name` and `student_name`. `name` cannot simply be added, because the sanitiser writes a placeholder there.

---

### F-3: Consent Card Lists Fewer Fields Than Employers Actually See

**Status:** ⚠️ Open, confirmed 22 December 2026; transparency gap (GDPR Art. 7 and Art. 13)

**Detail:** The consent card (`pool.outBody` in `frontend/lib/i18n/`, all five languages) says companies see "first name, country, German level, education and scores". `employer_candidate_card` also returns **age, German course enrolment, English level, field of study, years of work experience, trade interests, timeline, match score and reasons, and the consultant's note**. The current form does not collect English level or field of study, so those two are empty for new candidates.

The privacy policy (`/privacy`) is closer but not complete: it leaves out German course enrolment, match score and reasons, and the consultant's note. Consent must be specific at the moment it is given. Showing age to employers may also carry German anti-discrimination (AGG) risk, which needs a legal opinion.

**Recommended action:** Either list every shared field on the consent card, or drop `age` (and any field not needed for an employer's first decision) from `employer_candidate_card`. Then update the consent copy in all five languages and the privacy policy, and record the consent-text version with `employer_sharing_consent_at`.

---

### F-4: Two Tables Recorded in Production Without a Migration on `main`

**Status:** ⚠️ Open; repository side corrected 22 December 2026, production side not rechecked

**Detail:** `candidate_access_tokens` and `profile_update_requests` were recorded in production, with RLS on, on 2 December 2026. Nothing on `main` creates or reads them, so a rebuild from `main` would not recreate them. They were first thought to be made by hand, but both are defined in `20261202140000_candidate_access_and_profile_updates.sql` on the unmerged branch `b2b2c-redesign`, together with the code that uses them (results access by email link, German level updates). The columns match, so that migration was most likely applied ahead of the merge. The branch's other unmerged migration, `20261202130000_journey_completed_tasks.sql`, may have been applied too.

This conflicts with the drift check recorded the same day, which found no difference between production and the migrations. Both cannot describe the same moment.

**Recommended action:** Run `supabase db diff --linked` again, then decide whether the feature on `b2b2c-redesign` will ship. If yes, bring its migrations to `main` with it. Their timestamps are older than the newest migration on `main`, so the CLI needs `--include-all` to apply them. If not, confirm the tables are empty and drop them in a new migration.

---

### F-5: `early_access_requests` Has No Admin View or Retention Rule

**Status:** ⚠️ Open, confirmed 22 December 2026

**Detail:** Early-access and waitlist sign-ups (email, country, pathway; name and free-text blocker if given) are stored but not shown in any admin screen. The DPIA retention table (`docs/04`, section 6) does not mention them. The privacy policy's general "24 months from your last activity" is the only rule that could apply. Access and deletion requests for these rows must be handled by hand in Supabase.

More broadly, no code or migration deletes anything on a schedule, so the 24-month period for candidate data also depends on someone doing it by hand.

**Recommended action:** Set a retention period (e.g. delete 12 months after sign-up, or once the person becomes a candidate), document the manual deletion steps in `docs/06_gdpr_data_flows_and_subject_rights.md`, and decide how the 24-month rule is carried out.

---

### F-6: A Candidate With a Fee Event Cannot Be Erased by Cascade

**Status:** ⚠️ Open, found 22 December 2026

**Detail:** `docs/06` says erasure works by deleting the `students` row and letting it cascade. `introductions` cascades from `students`, but `fee_events.introduction_id` is `on delete restrict`. Once a placement has produced a fee, deleting the candidate fails with a foreign-key error. Reproduced on a local database built from the migrations.

**Recommended action:** Decide what must be kept for invoicing, then either anonymise the candidate row instead of deleting it, or detach fee events from the introduction. Update `docs/06` to match.

---

### F-7: Anyone With a Results Link Sees the Candidate's Full Name

**Status:** ⚠️ Open, found 22 December 2026

**Detail:** `GET /api/diagnostic/{id}/result` needs no login and returns the full name of an approved report (`services/public_report.py`), although that file's description says "first name". The matches endpoint likewise returns the AI's reasoning about the candidate. The random ID in the link is the only protection, and the results page has share and copy-link buttons.

**Recommended action:** Return the first name only, unless the full name is needed on the page (for example for the CV).

---

*Sensitive Data Inventory · Klar · June 2026, updated December 2026 · Review before any new field is added to any table*
