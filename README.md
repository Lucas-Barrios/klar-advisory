# Klar — Reviewed international Ausbildung candidates for German training companies

> Clear answers. Real pathways.

**Portfolio case study:** [Read the case study](https://lucasbarrios.co/work/klar-advisory) · **Live product:** [Try Klar](https://klaradvisory.de)

---

## What it is

Klar is a B2B2C platform. Candidates from any country use it **for free** (the check runs in English and Spanish today): an AI-assisted, human-reviewed Germany-readiness diagnostic, a month-by-month plan, matched public listings and a German CV and cover letter. Candidates who opt in can be introduced to German training companies. **Training companies pay** a staged fee per trainee: at contract signing, at start and after probation. Brand and logo rules: [docs/brand/README.md](docs/brand/README.md). See [docs/11_b2b2c_business_model.md](docs/11_b2b2c_business_model.md) and the decision record [docs/adr/0001](docs/adr/0001-redesign-in-place-for-b2b2c.md).

A student completes an 11-question intake form. Claude scores six weighted dimensions and drafts a readiness score, roadmap, and recommendations. **No result reaches a student automatically** — the diagnostic stays `pending` in the database until a human consultant approves it, and the approval gate is enforced in the API rather than left to process. Approved Ausbildung candidates who consented enter an employer pool. Deterministic rules decide eligibility and rank candidates per training place; a consultant proposes and shares each introduction; employers respond in their portal; fees accrue in a ledger at each milestone.

The engineering problems this repo is actually about: keeping a non-deterministic model inside a validated output contract, making the human-oversight gate structural instead of advisory, keeping personal data out of third-party traces, handling provider failures without leaking internals, and sharing candidate data with employers only with separate consent, pseudonymised, behind two human steps.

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
| Employer side | Hashed invite tokens, employer-scoped data access, pipeline state machine, fee ledger |
| Matching | Deterministic eligibility and match scoring with reason codes (no LLM in shortlisting) |
| Observability | LangSmith tracing (EU endpoint) with PII redaction, plus `ai_usage_events` cost/token telemetry |
| Reliability | Rate limiting, request IDs, per-call timeouts, bounded input length |
| Testing | 270 passing, 6 skipped (backend, offline); 72% coverage; ruff lint clean; frontend production build (incl. type-check) clean — see [Testing](#testing) |
| Evaluation evidence | Methodology and measured/not-measured boundaries documented in [docs/evaluation.md](docs/evaluation.md) |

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
6. Free for every candidate: matched Bundesagentur für Arbeit listings and a bilingual (German + English/Spanish) CV and cover letter with editable placeholders
7. Ausbildung candidates can opt in to the employer pool (separate consent, withdrawable in one click). Eligibility is checked by rules in `services/eligibility.py`
8. A consultant onboards a training company in `/admin/pipeline`, adds its places, ranks eligible candidates per place (`services/matching.py`), proposes and shares introductions, and sends the employer an invite link
9. The employer sees pseudonymised candidate cards in `/portal` and records interest, interviews and a signed training contract; the consultant confirms visa, start and probation
10. Each paid milestone creates an employer fee event (`services/pipeline.py`); candidates are never charged (§ 296a SGB III)

---

## Tech stack

**Backend (Python)**
- FastAPI 0.137.0
- Anthropic SDK 0.109.1 — raw SDK, not LangChain; wrapped with LangSmith 0.8.16 for tracing via EU endpoint (`eu.api.smith.langchain.com`)
- Supabase Python SDK 2.31.0 (PostgreSQL, EU-Frankfurt region)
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
│   │   ├── pipeline_admin.py       # employers, places, pool, introductions, fees
│   │   └── employer.py             # employer portal API (invite-token auth)
│   ├── services/                   # Business logic
│   ├── models/                     # Pydantic schemas
│   ├── tests/                      # pytest suite (270 passing, 6 skipped)
│   ├── pyproject.toml              # ruff + coverage configuration
│   ├── requirements.txt            # runtime dependencies
│   └── requirements-dev.txt        # lint + coverage tooling
├── frontend/                       # Next.js App Router
│   └── app/
│       ├── page.tsx                # Landing page
│       ├── diagnostic/             # Conversational intake form
│       ├── results/[id]/           # Results, documents, employer-pool consent
│       ├── employers/              # Landing page for training companies
│       ├── portal/                 # Employer portal (invite link)
│       └── admin/                  # Review dashboard + /admin/pipeline console
├── supabase/
│   └── migrations/                 # SQL migration files
├── scripts/
│   └── scan_secrets.sh             # CI secret scan (reports category, never values)
└── docs/                           # Compliance, ROI, strategic, and evaluation docs
    └── evaluation.md               # Evaluation methodology + evidence boundaries
```

---

## Running locally

**Backend**

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt          # runtime
pip install -r requirements-dev.txt      # lint, coverage (optional for running the app)
cp .env.example .env   # then fill in your real values
uvicorn main:app --reload
# Runs on http://localhost:8000
```

Required environment variables (see [backend/.env.example](backend/.env.example)):
`ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ADMIN_API_TOKEN`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `LANGSMITH_API_KEY`

**Frontend**

```bash
cd frontend
npm install
# Create .env.local with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL
# Optional: NEXT_PUBLIC_CONTACT_EMAIL (shown on /employers and the consent card)
npm run dev
# Runs on http://localhost:3000
```

---

## Compliance posture

Klar is designed around an architecturally enforced human-oversight gate aligned with the principles of EU AI Act Article 14. This repository documents the technical control; it does not claim to constitute legal advice, a formal conformity assessment, or a complete legal compliance determination.

Concretely, that control is: a diagnostic is written with `status = "pending"` and the API refuses to serve student-facing results until a consultant approves it. That is a property of the code, verified by tests — not a policy asking a human to remember to check.

The repository treats UC-01 (Germany Readiness Diagnostic) as High Risk under EU AI Act Annex III for design purposes — and, since the B2B2C redesign, the employer shortlist as recruitment and selection under Annex III point 4(a) ([docs/12](docs/12_b2b2c_compliance_amendment.md)), and a GDPR Data Protection Impact Assessment has been drafted. The supporting analysis in [docs/](docs/) documents the technical control, data flows, and self-assessment boundaries described above — conformity assessment, technical documentation outline, DPIA, data flows. It reflects design intent and self-assessment; it has not been reviewed or certified by a regulator, notified body, or lawyer.

### What is measured, and what is not

Being explicit about evidence, since a repository can easily imply more than it has established. The full methodology — what each check proves and, more importantly, what it does not — is in [docs/evaluation.md](docs/evaluation.md).

| Claim | Status |
| --- | --- |
| Backend test suite passes offline | **Measured** — 270 passed, 6 skipped, this repo, December 2026 (Python 3.13) |
| Frontend type-checks and builds | **Measured** — clean `next build` + `tsc --noEmit` |
| Human-review gate is enforced in code | **Measured** — covered by the test suite |
| PII redaction before third-party tracing | **Measured** — covered by `tests/test_trace_redaction.py` |
| Prompt stability across changes | **Measured** — `scripts/check_prompt_drift.py` in CI, 4/4 prompts unchanged |
| Backend lint | **Measured** — `ruff check .` clean (rules `E`, `F`, `W`) |
| Backend test coverage | **Measured** — 72% line+branch (Python 3.13), December 2026; CI floor 60% |
| Backend code formatting | **Not enforced** — `ruff format --check` would reformat 45 of 58 files; deliberately not a gate |
| Token, cost, and latency telemetry | **Implemented** — written per AI call; no aggregate measured or published |
| URL hallucination rate | **Partially measured** — one offline sample run, see [docs/url_hallucination_report.json](docs/url_hallucination_report.json); not a continuous production metric |
| Live model output quality | **Not measured** in production; evaluation scaffolding exists in `services/evaluation.py` and `scripts/run_evaluation.py` |
| Human review quality / reviewer agreement | **Not measured** |
| Overall hallucination rate in live use | **Not measured** |
| Uptime and latency | **Not measured** — no SLO or monitoring dashboard |
| User growth, revenue, conversion, business impact | **Not measured** — no commercial validation is claimed |

The deployed surface is public and functional. It has not been operated at scale, and this repository makes no production-reliability or business-outcome claims.

---

## Testing

Every check below runs offline. None requires provider credentials, and none calls a provider.

**Backend** (no API keys required — provider calls are mocked):

```bash
cd backend
pip install -r requirements.txt -r requirements-dev.txt
python -m pytest tests/ -v          # 270 passed, 6 skipped
python scripts/check_prompt_drift.py # 4/4 prompts unchanged
ruff check .                         # clean
python -m coverage run -m pytest tests/ && python -m coverage report   # 72%
```

Results above verified September 2026 on Python 3.13.9. The 6 skipped tests are live-API adversarial checks gated behind `KLAR_LIVE_API_TEST=1`; they are skipped by default and in CI so the suite never calls a provider. Note that the gate checks for the variable's *presence*, so CI leaves it unset rather than setting it to `0`.

Coverage is **72%** line-and-branch on Python 3.13 (December 2026, command above; September 2026 was 69% on 3.13.9 and 68% on the 3.12 CI runner — expect a similar small gap on CI). CI enforces a floor of 60%, set below both measurements to leave headroom rather than to assert a target. Coverage measures which lines the suite executes, not how well it asserts.

Lint uses ruff with rules `E`, `F`, `W` at line length 140 ([backend/pyproject.toml](backend/pyproject.toml)). `ruff format --check` is **not** a gate and does not currently pass — it would reformat 45 of 58 backend files, which is unrelated churn rather than a correctness fix. Import sorting (`I`) is off for the same reason.

**Frontend:**

```bash
cd frontend
npm ci
npm run build      # also runs the TypeScript compiler; 12 routes generated
npx tsc --noEmit   # run after a build: typed routes are generated into .next/types
```

Both pass on Node 22. There is no frontend test suite and no `lint` script, so neither is part of CI.

**CI** ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every push and PR to `main`, with `contents: read` permissions and concurrency cancellation:

| Job | Gates |
| --- | --- |
| Backend | ruff lint · pytest with coverage (floor 60%) · prompt-drift |
| Secret scan | pattern scan over tracked files; reports file, line, and category only — never the matched value |
| Frontend | `npm ci` · `npm run build` · `npx tsc --noEmit` |

All of the above were verified locally on the committed tree. A green GitHub Actions run is a separate observation from a local pass, and this README does not assert one on the reader's behalf — check the Actions tab for the current commit's status.

For what each check proves and what it does **not** prove, see [docs/evaluation.md](docs/evaluation.md).

---

## License

Original source code in this repository is released under the [MIT License](LICENSE). Third-party dependencies, provider services, trademarks, branding, personal data, and external content remain subject to their respective terms.

Concretely, the MIT grant covers the code written for Klar. It does **not** grant any right to Anthropic, Supabase, Resend, LangSmith, n8n, or Cal.com services; to third-party dependencies, which keep their own licences; to Bundesagentur für Arbeit listings or other external content; to the Klar name, logo, or branding; to the Next.js and Vercel marks in `frontend/public/`; or to any personal or user-submitted data.

---

## Author

Lucas Barrios — independent applied AI product build.
