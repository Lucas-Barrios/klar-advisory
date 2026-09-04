# Klar — Germany Readiness Diagnostic & Application Platform

> Clear answers. Real pathways.

**Portfolio case study:** [Read the case study](https://lucasbarrios.co/work/klar-advisory) · **Live product:** [Try Klar](https://klaradvisory.de)

---

## What it is

Klar is an AI-assisted Germany-readiness diagnostic for Latin American students and professionals pursuing university, Ausbildung, or work-visa pathways. It combines a structured intake, Claude-based scoring across six weighted dimensions, a human-review gate, and an optional application-document workflow.

A student completes an 11-question intake form. Claude scores six weighted dimensions and drafts a readiness score, roadmap, and recommendations. **No result reaches a student automatically** — the diagnostic stays `pending` in the database until a human consultant approves it, and the approval gate is enforced in the API rather than left to process. Students who want to act on their results can buy a self-serve €39 Germany Application Kit that unlocks Bundesagentur für Arbeit matched positions plus a bilingual CV and cover letter.

The engineering problems this repo is actually about: keeping a non-deterministic model inside a validated output contract, making the human-oversight gate structural instead of advisory, keeping personal data out of third-party traces, and handling payment and provider failures without leaking internals.

---

## Engineering at a glance

| Concern | Implementation |
| --- | --- |
| API | FastAPI (Python 3.12/3.13) |
| Frontend | Next.js 16 App Router and React 19 |
| AI provider | Anthropic SDK (raw SDK, not LangChain), model configurable via `ANTHROPIC_MODEL` |
| Structured output | Pydantic schemas validating every AI response, with defensive JSON parsing that raises typed errors instead of `KeyError` |
| Human oversight | Diagnostic remains `pending` until consultant approval; enforced in the API layer |
| Data | Supabase / PostgreSQL (EU-Frankfurt) |
| Payments | Stripe Checkout with webhook signature verification |
| Observability | LangSmith tracing (EU endpoint) with PII redaction, plus `ai_usage_events` cost/token telemetry |
| Reliability | Rate limiting, request IDs, per-call timeouts, bounded input length |
| Testing | 241 passing, 6 skipped (backend, offline); frontend type-check and production build both clean — see [Testing](#testing) |

---

## Live surfaces

- **Product:** https://klaradvisory.de (apex redirects to `www`)
- **Backend API:** https://klar-backend-ko6m.onrender.com — hosted on a free tier, so the first request after idle can cold-start slowly

---

## How it works

1. Student completes an 11-question conversational intake form (language level, education, pathway goal, timeline, finances)
2. Claude Sonnet (`claude-sonnet-4-6`) scores six weighted dimensions — Language (25%), Education (20%), Pathway Fit (20%), Timeline (15%), Financial (10%), Documentation (10%) — and generates an overall readiness score (0–100), dimension breakdown, month-by-month roadmap, and three specific recommendations
3. Result stored as `pending` in Supabase; n8n webhook fires a "new diagnostic pending review" notification to Cleo
4. Cleo reviews the diagnostic in the admin dashboard and approves or returns for revision — no result reaches a student without human sign-off (see [Compliance posture](#compliance-posture))
5. On approval: Resend (via REST API) delivers a personalised result email to the student; the results page shows the full score and roadmap
6. Student can optionally purchase the **€39 Germany Application Kit** via Stripe Checkout — unlocks real Bundesagentur für Arbeit matched Ausbildung and job positions, plus bilingual (German + English/Spanish) AI-generated CV and cover letter with editable placeholders
7. A free 15-minute consultation (Cal.com) is available as an optional trust-building touchpoint

---

## Tech stack

**Backend (Python)**
- FastAPI 0.137.0
- Anthropic SDK 0.109.1 — raw SDK, not LangChain; wrapped with LangSmith 0.8.16 for tracing via EU endpoint (`eu.api.smith.langchain.com`)
- Supabase Python SDK 2.31.0 (PostgreSQL, EU-Frankfurt region)
- Stripe 15.2.1 (Checkout session creation + webhook signature verification)
- slowapi 0.1.9 (rate limiting)
- httpx 0.28.1 (Resend transactional email via REST API)
- uvicorn 0.49.0

**Frontend (TypeScript)**
- Next.js 16.2.9 (App Router)
- React 19
- Tailwind CSS v4
- @supabase/supabase-js 2.x
- lucide-react (icons)
- jspdf (client-side PDF export)

**Infrastructure**
- Vercel (frontend hosting)
- Render (backend hosting)
- Supabase (PostgreSQL, EU-Frankfurt)
- n8n (internal consultant notification only — "new diagnostic pending review" alert to Cleo; student-facing emails go through Resend directly, not n8n)
- LangSmith (AI tracing, EU endpoint)

---

## Project structure

```
klar-advisory/
├── backend/                        # FastAPI app
│   ├── main.py
│   ├── database.py
│   ├── agents/                     # AI agents (raw Anthropic SDK + LangSmith)
│   │   ├── germany_diagnostic.py
│   │   ├── ausbildung_matcher.py
│   │   └── document_factory.py
│   ├── routers/                    # API route handlers
│   │   ├── diagnostic.py
│   │   ├── admin.py
│   │   └── payments.py
│   ├── services/                   # Business logic
│   ├── models/                     # Pydantic schemas
│   ├── tests/                      # pytest suite (241 passing, 6 skipped)
│   └── requirements.txt
├── frontend/                       # Next.js App Router
│   └── app/
│       ├── page.tsx                # Landing page
│       ├── diagnostic/             # Conversational intake form
│       ├── results/[id]/           # Results page + Application Kit unlock
│       └── admin/                  # Consultant review dashboard
├── supabase/
│   └── migrations/                 # SQL migration files
├── docs/                           # Compliance, ROI, and strategic docs
└── final-project-lucas-barrios/    # Ironhack capstone submission copies
```

---

## Running locally

**Backend**

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then fill in your real values
uvicorn main:app --reload
# Runs on http://localhost:8000
```

Required environment variables (see [backend/.env.example](backend/.env.example)):
`ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ADMIN_API_TOKEN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `LANGSMITH_API_KEY`

**Frontend**

```bash
cd frontend
npm install
# Create .env.local with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL
npm run dev
# Runs on http://localhost:3000
```

---

## Compliance posture

Klar is designed around an architecturally enforced human-oversight gate aligned with the principles of EU AI Act Article 14. This repository documents the technical control; it does not claim to constitute legal advice, a formal conformity assessment, or a complete legal compliance determination.

Concretely, that control is: a diagnostic is written with `status = "pending"` and the API refuses to serve student-facing results until a consultant approves it. That is a property of the code, verified by tests — not a policy asking a human to remember to check.

The repository treats UC-01 (Germany Readiness Diagnostic) as High Risk under EU AI Act Annex III for design purposes, and a GDPR Data Protection Impact Assessment has been drafted. The supporting analysis in [docs/](docs/) — conformity assessment, technical documentation outline, DPIA, data flows — was produced as part of an applied consulting capstone. It reflects design intent and self-assessment; it has not been reviewed or certified by a regulator, notified body, or lawyer.

### What is measured, and what is not

Being explicit about evidence, since a repository can easily imply more than it has established:

| Claim | Status |
| --- | --- |
| Backend test suite passes offline | **Measured** — 241 passed, 6 skipped, this repo, September 2026 |
| Frontend type-checks and builds | **Measured** — clean `next build` + `tsc --noEmit` |
| Human-review gate is enforced in code | **Measured** — covered by the test suite |
| PII redaction before third-party tracing | **Measured** — covered by `tests/test_trace_redaction.py` |
| Prompt stability across changes | **Measured** — `scripts/check_prompt_drift.py` in CI |
| URL hallucination rate | **Partially measured** — one offline sample run, see [docs/url_hallucination_report.json](docs/url_hallucination_report.json); not a continuous production metric |
| Live model output quality | **Not measured** in production; evaluation scaffolding exists in `services/evaluation.py` and `scripts/run_evaluation.py` |
| Human review quality / reviewer agreement | **Not measured** |
| Overall hallucination rate in live use | **Not measured** |
| Uptime and latency | **Not measured** — no SLO or monitoring dashboard |
| User growth, revenue, conversion, business impact | **Not measured** — no commercial validation is claimed |

The deployed surface is public and functional. It has not been operated at scale, and this repository makes no production-reliability or business-outcome claims.

---

## Testing

**Backend** (no API keys required — provider calls are mocked):

```bash
cd backend && pytest tests/ -v
```

`241 passed, 6 skipped` (September 2026, Python 3.13). The 6 skipped tests are live-API adversarial checks gated behind `KLAR_LIVE_API_TEST=1`; they are skipped by default and in CI so the suite never calls a provider.

Prompt-drift check (also runs in CI):

```bash
cd backend && python scripts/check_prompt_drift.py
```

**Frontend:**

```bash
cd frontend
npm ci
npm run build      # also runs the TypeScript compiler
npx tsc --noEmit   # run after a build: typed routes are generated into .next/types
```

Both pass on Node 22. There is currently no `lint` script and no backend linter/type-checker configured, so those checks are not part of CI.

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs the backend suite plus prompt-drift on every push and PR to `main`, and the frontend build plus type-check.

---

## Author

Lucas Barrios — originally built as an Ironhack Berlin AI & Integration Consulting capstone (June 2026), and developed further since.
