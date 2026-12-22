# Contributing to Klar

Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit.

## Setup

**Backend** (Python 3.12 or 3.13)

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env          # fill in the required values
uvicorn main:app --reload     # http://localhost:8000
```

**Frontend** (Node 22)

```bash
cd frontend
npm ci
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                   # http://localhost:3000
```

Before writing frontend code, read `frontend/AGENTS.md`: this Next.js version
has breaking changes, and its own docs are in `node_modules/next/dist/docs/`.

## Checks (all run in CI on every push and PR to `main`)

```bash
# backend
cd backend
ruff check . && ruff format --check .
LANGSMITH_TRACING=false python -m pytest tests/ -q
python scripts/check_prompt_drift.py

# frontend
cd frontend
npm run lint && npm run format:check
npm run build && npm run typecheck   # typecheck after build: typed routes live in .next/types
npx playwright install chromium      # once
npm run test:e2e                     # smoke tests against the production build
```

Fix formatting with `ruff format .` and `npm run format`.

The backend tests never call a provider. Six live-API tests run only when
`KLAR_LIVE_API_TEST` is set to any value (even `0`), so leave it unset.

## Conventions

- **Keep routers thin.** HTTP parsing and auth in `routers/`, logic in `services/`.
- **Rules in code, not in prompts.** Eligibility, matching scores and fees are deterministic.
- **Send email only through `services/mailer.send_email`**, with a template from
  `services/email_templates.py`. Never let a notification raise.
- **No personal data in logs or traces.** Use `services/redaction.py`.
- **New settings** go in `backend/settings.py` and both `.env.example` files.
- **Frontend colours** come from the CSS variables in `app/globals.css` (or `colors`
  in `components/ui.tsx`). No hex values in components.
- **API calls** use `API_URL` / `apiFetch` from `lib/api.ts`.
- **Candidate-facing text** goes in `lib/i18n/en.ts` and then every other language
  file. The build fails if a language is missing a key. Legal pages stay English.
- **Browser storage** is read with `useStoredValue` from `lib/browserStore.ts`,
  not in an effect.
- Route-private code lives next to the page in `_lib/` and `_components/`.

## Prompt changes

Five prompts have versions in `backend/services/diagnostic_versions.py`:

| Prompt | Location | Version constant |
| --- | --- | --- |
| Readiness diagnostic | `agents/germany_diagnostic.py` | `DIAGNOSTIC_PROMPT_VERSION_DEFAULT` |
| Position matcher | `agents/ausbildung_matcher.py` | `MATCH_PROMPT_VERSION_DEFAULT` |
| Document factory | `agents/document_factory.py` | `DOCUMENT_PROMPT_VERSION_DEFAULT` |
| Document regeneration | `agents/document_factory.py` | `REGENERATE_PROMPT_VERSION_DEFAULT` |
| Report translation | `agents/report_translator.py` | `TRANSLATION_PROMPT_VERSION_DEFAULT` |

To change one:

1. Read the whole diff of the prompt text, not a summary. Check whether it
   changes score calibration (re-run the evaluation, see `docs/evaluation.md`),
   whether it puts user input into the prompt unescaped, and whether it
   contradicts `docs/known_limitations.md`.
2. Bump the version constant.
3. Run `python scripts/check_prompt_drift.py --update` and commit the version
   change, the prompt and `.prompt_hashes` together. CI fails if a prompt
   changes without a version bump.

## Database migrations

Applied from the terminal with the Supabase CLI, not by hand in the SQL editor.
Once per machine: `brew install supabase/tap/supabase`, then `supabase login` and
`supabase link --project-ref lqcegsaljklthkdfansf`.

Always pass `--linked` when you mean production. From version 3 the CLI targets the
local database unless told otherwise; `--linked` works in versions 2 and 3 (version 3
prints a deprecation notice in favour of `--remote`, which version 2 does not have).

- **Create** with `make db-new name=add_foo_to_bar` (`supabase migration new`), which
  writes `supabase/migrations/YYYYMMDDHHMMSS_add_foo_to_bar.sql`.
  Never edit a migration that has been applied.
- Make it safe to run twice where you can (`if not exists`).
- **Review** with `make db-push-dry` (`supabase db push --linked --dry-run`) and read the
  output. `--dry-run` writes nothing.
- **Apply** with `supabase db push --linked` **before** merging code that depends on it.
  There is deliberately no `make` target for this step.
- **Confirm** with `make db-status` (`supabase migration list --linked`): every migration
  should appear in both the Local and Remote columns.
- Never run `supabase db reset` against the linked project; it drops the database.
  `supabase/config.toml` is committed, access tokens and database passwords are not.

## Shipping

- Branch from `main`, open a PR, wait for CI.
- Merging to `main` deploys the website (Vercel) and the API (Render).
- After a deploy, open the home page, the check, `/admin` and a results link.
