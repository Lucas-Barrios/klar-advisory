# Architecture

How Klar is put together, for an engineer taking over. Product context is in the
[README](../README.md) and [docs/11](11_b2b2c_business_model.md); how to work on the
code is in [CONTRIBUTING](../CONTRIBUTING.md).

## The system in one picture

```
 Candidate / employer / consultant (browser)
        │
        ▼
 Next.js website (Vercel)  ── frontend/
        │  HTTPS, JSON. The browser never talks to the database.
        ▼
 FastAPI (Render, deploys from main)  ── backend/
        │                 │                 │
        ▼                 ▼                 ▼
 Supabase Postgres   Anthropic API      Resend (email)
 (EU, service role)  (via LangSmith,    hello@klaradvisory.de
                      PII redacted)
```

Three people use it:

- **Candidates** take the check, wait for review, then read their report, plan,
  matched listings and generated CV / cover letter. Free.
- **The consultant** approves or rejects each report at `/admin`, and runs
  employers, places, introductions and fees at `/admin/pipeline`.
- **Training companies** see pseudonymised candidates in an invite-only portal
  at `/portal` and pay staged fees when a placement moves forward.

## Main flow: a candidate's report

1. **Precheck** (`POST /api/intake/precheck`, `routers/intake.py`): rule-based,
   instant, no personal data. Eligibility is never decided by the model.
2. **Submit** (`POST /api/diagnostic/`, `routers/diagnostic.py`):
   - intake answers are normalised (`services/candidate_intake.py`);
   - the student and a `pending` diagnostic are stored;
   - the diagnostic agent drafts the report (`agents/germany_diagnostic.py`),
     validated against Pydantic schemas;
   - background jobs: email the consultant (`services/notifications.py`) and
     match open positions (`services/matching_job.py`).
3. **Review** (`POST /api/admin/diagnostics/{id}/review`, `routers/admin.py`):
   the report stays invisible until a consultant approves it. This gate is in
   the API, not the UI.
4. **Approval email** (`services/notifications.py`): in the candidate's language.
   For non-English candidates the report is machine-translated first
   (`agents/report_translator.py`, cached in `diagnostics.report_translations`),
   so the link opens instantly.
5. **Results** (`GET /api/diagnostic/{id}/result`): shaped by
   `services/public_report.py`, which never returns contact details. The page
   (`frontend/app/results/[id]`) shows the English report until the translation
   arrives, and always says it is a translation.

## Backend layout (`backend/`)

| Path | What lives there |
| --- | --- |
| `main.py` | App, middleware (request IDs, CORS, rate limits), router registration, logging setup |
| `settings.py` | URLs, email, database and timeout settings, read at call time |
| `routers/` | HTTP only: parse, authorise, call services, shape the response. `admin*.py` and `regulatory.py` and `pipeline_admin.py` all require `ADMIN_API_TOKEN` (a test checks every `/api/admin` route) |
| `services/` | Business logic. `mailer.py` is the only email sender; `email_templates.py` builds every email; `notifications.py`, `matching_job.py` are background jobs |
| `agents/` | The five model calls: diagnostic, matcher, document factory (generate and regenerate), report translator. Each prompt has a version in `services/diagnostic_versions.py` |
| `models/schemas.py` | Pydantic request and response models |
| `tests/` | pytest, fully offline. `fake_db.py` is an in-memory Supabase stand-in |
| `scripts/check_prompt_drift.py` | Fails CI when a prompt changes without a version bump |

Rules worth keeping:

- **Deterministic work stays in code.** Eligibility, pool rules, match scores and
  fees are Python, with reason codes. The model drafts text; it does not decide.
- **Nothing that sends or notifies may raise.** `send_email()` returns a bool;
  background jobs log and record failures in `audit_log`.
- **Personal data stays out of logs and traces.** Use
  `services/redaction.py` (`mask_email_for_log`, `redact_sensitive_text`).
- **Every database call that can fail goes through `supabase_guard`**, which
  turns errors into a generic 503 instead of leaking details.

## Frontend layout (`frontend/`)

Next.js 16 App Router with React 19 and Tailwind v4. **Read
`frontend/AGENTS.md` first:** this Next.js version differs from older docs.

| Path | What lives there |
| --- | --- |
| `app/<route>/page.tsx` | One folder per page. Route-private code sits beside it in `_lib/` (no React) and `_components/` |
| `app/results/[id]/` | Report (`ResultsContent`), translation hook, document factory |
| `app/admin/` | Review dashboard: `_lib/useAdminDashboard.ts` holds the state; `page.tsx` is layout only |
| `components/` | Shared UI: `ui.tsx` (the small design kit and `colors`), `Nav`, `LanguageToggle`, landing sections |
| `lib/api.ts` | `API_URL` and `apiFetch`. The only place the API address is read |
| `lib/i18n/` | One file per language, typed against `en.ts`: a missing key fails the build |
| `lib/landingCopy.ts` | Marketing copy for the landing and employer pages |
| `lib/browserStore.ts` | Reading localStorage / sessionStorage through `useSyncExternalStore` (no read-after-mount effects) |
| `app/globals.css` | Colour tokens (`--bg`, `--text`, `--accent`, …) and the brand system. Inline styles use these variables, never hex |
| `e2e/` | Playwright smoke tests: every candidate page in all five languages, phone and desktop |

Language is chosen by `?lang=` in a link, then the visitor's saved choice, then
the browser language (`lib/LanguageContext.tsx`). Legal pages are English only
on purpose.

## Data

Supabase Postgres in `eu-west-1`. All schema changes are SQL files in
`supabase/migrations/`, applied in timestamp order. Row-level security is on and
only the service role (the API) reads or writes. Main tables:

- Candidates: `students`, `diagnostics` (report, scores, review status,
  translations), `ausbildung_matches`, `trades` (occupation list)
- Employer side: `employers`, `employer_access_tokens` (hashed invite links),
  `training_positions`, `introductions`, `fee_events`. The candidate pool is
  derived from consenting, approved students rather than stored separately
- Public listings cache: `ausbildung_positions`
- Operations: `audit_log`, `ai_usage_events` (tokens and cost), `early_access_requests`
- Regulatory monitoring: `tracked_sources`, `regulatory_changes`, `alerts_sent`
- Evaluation: `evaluation_datasets`, `evaluation_examples`, `evaluation_runs`,
  `evaluation_results`, `evaluation_experiments`, `evaluation_comparisons`

## Deployment

| Piece | Where | How |
| --- | --- | --- |
| Website | Vercel project `klar-advisory`, domain `www.klaradvisory.de` | Every push to `main` deploys; PRs get preview URLs |
| API | Render web service, `klar-backend-ko6m.onrender.com` | Every push to `main` deploys. Free tier: first request after idle is slow |
| Database | Supabase project `lqcegsaljklthkdfansf` | Migrations are applied with the Supabase CLI against the linked project (see CONTRIBUTING) |
| Email | Resend, domain `klaradvisory.de` | SPF, DKIM and DMARC are set in DNS |

Environment variables: [`backend/.env.example`](../backend/.env.example) and
[`frontend/.env.example`](../frontend/.env.example) list every one the code reads,
with defaults.

## Known gaps

- The tracker, matched-positions and CV / cover-letter screens still have
  English-only text; the rest of the candidate site is in five languages.
- `app/diagnostic/page.tsx` (the check) is still one ~700-line stateful
  component; the step renderers are the next thing to split out.
- Migrations are applied with the Supabase CLI against the linked project
  (`supabase/config.toml`, `make db-push-dry` then `supabase db push`). The 17
  migrations predating the CLI were applied to production by hand; their
  versions have since been backfilled into the remote migration history, so
  `make db-status` shows all 17 in step on both sides and `supabase db diff
  --linked` reports no drift. The CLI is now the way migrations are applied —
  new schema changes go in as a migration file and are pushed, not run by hand
  in the SQL editor.
- LangSmith clients are created when the agents are imported, so local test runs
  print connection warnings when there is no network. They do not affect results.
