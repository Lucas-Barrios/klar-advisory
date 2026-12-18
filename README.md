# Klar: a recruiting platform for international Ausbildung candidates

> From anywhere to a training contract in Germany.

**Live product:** [klaradvisory.de](https://klaradvisory.de) · **For training companies:** [klaradvisory.de/employers](https://klaradvisory.de/employers) · **Case study:** [lucasbarrios.co/work/klar-advisory](https://lucasbarrios.co/work/klar-advisory) · **Contact:** hello@klaradvisory.de

---

## What it is

Klar is a recruiting platform for the German **Ausbildung** (paid vocational training). It connects people from any country who want an Ausbildung with German training companies that cannot fill their places.

- **Candidates use Klar for free.** A short check tells them straight away whether they meet the basic rules, then an AI-drafted, human-reviewed readiness report, a month-by-month plan, matched public listings, and a German CV and cover letter. The site and emails are in English, German, Spanish, French and Portuguese. Reports are reviewed in English and machine-translated after approval, with a note saying so.
- **Training companies pay**, and only when a placement moves forward: a staged fee at contract signing, at start, and after probation. Candidates are never charged (§ 296a SGB III).
- **Candidates are shared only with separate consent**, pseudonymised, and only after two human steps: a consultant approves the report and proposes each introduction.

Why the model changed from a paid consumer kit to B2B2C, and what was kept: [docs/11](docs/11_b2b2c_business_model.md), the decision record [docs/adr/0001](docs/adr/0001-redesign-in-place-for-b2b2c.md), and the compliance amendment [docs/12](docs/12_b2b2c_compliance_amendment.md). Brand and logo rules: [docs/brand](docs/brand/README.md).

The engineering problems this repo is actually about: keeping a non-deterministic model inside a validated output contract, making the human-oversight gate structural instead of advisory, keeping AI out of the decisions that rules can make (eligibility, shortlisting, fees), keeping personal data out of third-party traces, and sharing candidate data with employers only with consent, pseudonymised, behind two human steps.

---

## Status

Live and pre-revenue (December 2026). The candidate check, review dashboard, employer portal and pipeline console are deployed; Klar is looking for its first pilot training companies. No placements, revenue or user numbers are claimed. See [What is measured, and what is not](#what-is-measured-and-what-is-not).

---

## Engineering at a glance

| Concern | Implementation |
| --- | --- |
| API | FastAPI (Python 3.12/3.13) |
| Frontend | Next.js 16 App Router and React 19, Tailwind v4, own design system (departure-board theme) |
| AI provider | Anthropic SDK (raw SDK, not LangChain), model configurable via `ANTHROPIC_MODEL` |
| Structured output | Pydantic schemas validating every AI response, with defensive JSON parsing that raises typed errors instead of `KeyError` |
| Human oversight | Report stays `pending` until a consultant approves it; enforced in the API layer |
| Rules, not AI | Eligibility precheck, pool rules, match scoring with reason codes and the fee schedule are deterministic code |
| Data | Supabase / PostgreSQL (EU, Dublin `eu-west-1`), row-level security, service-role-only access |
| Employer side | Hashed invite tokens, employer-scoped data access, pipeline state machine, fee ledger |
| Email | Resend from `hello@klaradvisory.de` (SPF, DKIM, DMARC on the domain); replies go to the same inbox |
| Observability | LangSmith tracing (EU endpoint) with PII redaction, plus `ai_usage_events` cost/token telemetry |
| Reliability | Rate limiting, request IDs, per-call timeouts, bounded input length |
| Testing | 317 offline backend tests, 75% coverage, ruff lint and format; ESLint, Prettier, type-check and 42 Playwright smoke tests on the frontend (5 languages, phone and desktop). Current figures and how to reproduce them: [Testing](#testing) |
| Evaluation evidence | Methodology and measured/not-measured boundaries documented in [docs/evaluation.md](docs/evaluation.md) |

---

## Live surfaces

- **Candidates:** https://klaradvisory.de and the check at `/diagnostic` (apex redirects to `www`)
- **Training companies:** `/employers`, a 30-minute intro call via Cal.com, and the invite-only portal at `/portal`
- **Backend API:** https://klar-backend-ko6m.onrender.com runs on Render's free tier, so the first request after a quiet spell can take up to a minute

---

## How it works

**Candidate side (free)**

1. The check starts with one question: Ausbildung or not. University and work-visa applicants are pointed to Make it in Germany and can join a waitlist.
2. Stage 1 asks no name or email: age, country, school-leaving certificate, German level (and whether it is certified), target occupation, start date. It ends with an instant rule-based answer (`POST /api/intake/precheck`, `services/eligibility.py`). Under-18s stop here and nothing is stored.
3. Stage 2 covers the details that matter to a training company (German course, driving licence where the trade needs it, region flexibility, passport, how the first months are funded, education, experience), then contact details and processing consent.
4. Claude (`claude-sonnet-4-6`) scores six weighted dimensions and drafts a readiness score (0 to 100), a month-by-month roadmap and three recommendations. The result is stored as `pending`; nothing reaches the candidate yet.
5. A consultant reviews it in `/admin` and approves or returns it. On approval, Resend emails the candidate and the results page opens, with matched Bundesagentur für Arbeit listings and a bilingual CV and cover letter.
6. Separately from the processing consent, Ausbildung candidates can opt in to employer introductions, withdrawable in one click.

**Employer side (paid)**

7. A consultant onboards a training company in `/admin/pipeline`, adds its places, ranks eligible candidates per place (`services/matching.py`), proposes and shares introductions, and sends the company an invite link.
8. The company sees pseudonymised candidate cards in `/portal` and records interest, interviews and a signed training contract; the consultant confirms visa, start and probation.
9. Each paid milestone creates a fee event in the ledger (`services/pipeline.py`).

---

## Tech stack

**Backend (Python)**
- FastAPI 0.137.0
- Anthropic SDK 0.109.1, used directly rather than through LangChain, and wrapped with LangSmith 0.8.16 for tracing via the EU endpoint (`eu.api.smith.langchain.com`)
- Supabase Python SDK 2.31.0 (PostgreSQL, EU, Dublin `eu-west-1`)
- slowapi 0.1.9 (rate limiting)
- httpx 0.28.1 (Resend transactional email via REST API)
- uvicorn 0.49.0

**Frontend (TypeScript)**
- Next.js 16.2.9 (App Router)
- React 19
- Tailwind CSS v4
- lucide-react (icons)
- jspdf (client-side PDF export)

**Infrastructure**
- Vercel (frontend hosting)
- Render (backend hosting)
- Supabase (PostgreSQL, EU, Dublin `eu-west-1`)
- Consultant alerts ("new report pending review") go by email through Resend to `CONSULTANT_EMAIL`; an n8n webhook is optional (`N8N_WEBHOOK_URL`)
- Resend (transactional email from `hello@klaradvisory.de`)
- Cal.com (intro calls for training companies)
- LangSmith (AI tracing, EU endpoint)

---

## Project structure

```
klar-advisory/
├── backend/                     # FastAPI app (Render)
│   ├── main.py                  # app, middleware, routers, logging
│   ├── settings.py              # URLs, email, database, timeouts
│   ├── agents/                  # the five model calls (raw Anthropic SDK + LangSmith)
│   ├── routers/                 # HTTP only: intake, diagnostic, admin (review / stats /
│   │                            #   evaluation), pipeline_admin, employer, regulatory
│   ├── services/                # business logic: mailer, email templates, notifications,
│   │                            #   matching job, public report, translations, rules
│   ├── models/schemas.py        # Pydantic models
│   └── tests/                   # pytest, fully offline
├── frontend/                    # Next.js App Router (Vercel)
│   ├── app/                     # one folder per page; route-private _lib/ and _components/
│   ├── components/              # shared UI, nav, landing sections
│   ├── lib/                     # api.ts, i18n/ (one file per language), storage hooks
│   └── e2e/                     # Playwright smoke tests
├── supabase/migrations/         # SQL, applied in timestamp order
├── scripts/scan_secrets.sh      # CI secret scan (reports category, never values)
└── docs/                        # architecture, business model, compliance, evaluation, brand
```

How the pieces fit: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Running locally

```bash
# API: http://localhost:8000
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env          # fill in the required values
uvicorn main:app --reload

# Website: http://localhost:3000
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Every environment variable, with its default, is listed in
[backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example).
Conventions and the prompt-change process: [CONTRIBUTING.md](CONTRIBUTING.md).

---

## Compliance posture

Klar is designed around an architecturally enforced human-oversight gate aligned with the principles of EU AI Act Article 14. This repository documents the technical control; it does not claim to constitute legal advice, a formal conformity assessment, or a complete legal compliance determination.

Concretely, that control is: a diagnostic is written with `status = "pending"` and the API refuses to serve candidate-facing results until a consultant approves it. That is a property of the code, verified by tests, not a policy that relies on someone remembering to check.

For design purposes, the repository treats UC-01 (the readiness report) as High Risk under EU AI Act Annex III. Since the B2B2C redesign it also treats the employer shortlist as recruitment and selection under Annex III point 4(a) ([docs/12](docs/12_b2b2c_compliance_amendment.md)). A GDPR Data Protection Impact Assessment has been drafted. The analysis in [docs/](docs/) covers the conformity assessment, a technical documentation outline, the DPIA and the data flows. It reflects design intent and self-assessment; it has not been reviewed or certified by a regulator, notified body or lawyer.

### What is measured, and what is not

A repository can easily imply more than it has established, so this section is explicit about evidence. The full methodology, including what each check does not prove, is in [docs/evaluation.md](docs/evaluation.md).

| Claim | Status |
| --- | --- |
| Backend test suite passes offline | **Measured**: 317 passed, 6 skipped, 18 December 2026 (Python 3.13) |
| Frontend type-checks and builds | **Measured**: clean `next build` and `tsc --noEmit`, both run in CI |
| Human-review gate is enforced in code | **Measured**: covered by the test suite |
| PII redaction before third-party tracing | **Measured**: covered by `tests/test_trace_redaction.py` |
| Prompt stability across changes | **Measured**: `scripts/check_prompt_drift.py` in CI, 5/5 prompts unchanged |
| Backend lint | **Measured**: `ruff check .` clean (rules `E`, `F`, `W`) |
| Backend test coverage | **Measured**: 75% line and branch (Python 3.13), 18 December 2026; CI floor 60% |
| Backend code formatting | **Enforced**: `ruff format --check` is a CI gate and passes on all 87 files |
| Token, cost, and latency telemetry | **Implemented**: written per AI call; no aggregate measured or published |
| URL hallucination rate | **Partially measured**: one offline sample run, see [docs/url_hallucination_report.json](docs/url_hallucination_report.json); not a continuous production metric |
| Live model output quality | **Not measured** in production; evaluation scaffolding exists in `services/evaluation.py` and `scripts/run_evaluation.py` |
| Human review quality / reviewer agreement | **Not measured** |
| Overall hallucination rate in live use | **Not measured** |
| Uptime and latency | **Not measured**: no SLO or monitoring dashboard |
| User growth, revenue, conversion, business impact | **Not measured**: no commercial validation is claimed |

The deployed surface is public and functional. It has not been operated at scale, and this repository makes no production-reliability or business-outcome claims.

---

## Testing

Every check below runs offline. None requires provider credentials, and none calls a provider.

```bash
# Backend
cd backend
ruff check . && ruff format --check .
LANGSMITH_TRACING=false python -m pytest tests/ -q     # 317 passed, 6 skipped
python scripts/check_prompt_drift.py                   # 5/5 prompts unchanged
python -m coverage run -m pytest tests/ && python -m coverage report   # 75%

# Frontend
cd frontend
npm run lint && npm run format:check
npm run build && npm run typecheck
npm run test:e2e        # 42 smoke tests against the production build
```

Backend figures last verified 18 December 2026 on Python 3.13; the frontend checks run in CI on Node 22. The 6 skipped tests call the
live API and run only when `KLAR_LIVE_API_TEST` is set; the gate checks presence,
not value, so CI leaves it unset. CI enforces a coverage floor of 60%, set below
the measurement to leave headroom. Coverage shows which lines run, not how well
they are asserted.

The smoke tests open the home page, the check and the employer page in all five
languages on a phone and a desktop viewport (right headline, no sideways
overflow, no page errors), check language switching, and render the legal,
admin and portal pages. They do not exercise flows that need the API.

**CI** ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every push and PR to `main`:

| Job | Gates |
| --- | --- |
| Backend | ruff lint and format · pytest with coverage (floor 60%) · prompt drift |
| Secret scan | pattern scan over tracked files; reports file, line and category only, never the value |
| Frontend | ESLint · Prettier · build · type-check · Playwright smoke tests |

For what each check proves and what it does **not** prove, see [docs/evaluation.md](docs/evaluation.md).

---

## License

Original source code in this repository is released under the [MIT License](LICENSE). Third-party dependencies, provider services, trademarks, branding, personal data, and external content remain subject to their respective terms.

Concretely, the MIT grant covers the code written for Klar. It does **not** grant any right to Anthropic, Supabase, Resend, LangSmith, n8n, or Cal.com services; to third-party dependencies, which keep their own licences; to Bundesagentur für Arbeit listings or other external content; to the Klar name, logo, or branding; to the Next.js and Vercel marks in `frontend/public/`; or to any personal or user-submitted data.

---

## Author

Lucas Barrios. I built Klar as an independent product, working with AI coding agents (mainly Claude Code) under my own direction and review, which is why Claude shows up as a co-author on many commits. I set the architecture, the rules and the tests, and I review the changes before they merge.
