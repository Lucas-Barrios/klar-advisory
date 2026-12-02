# Klar — reviewed international Ausbildung candidates for German training companies

> From anywhere to a training contract in Germany.

**Live product:** [klaradvisory.de](https://klaradvisory.de) · **For training companies:** [klaradvisory.de/employers](https://klaradvisory.de/employers) · **Case study:** [lucasbarrios.co/work/klar-advisory](https://lucasbarrios.co/work/klar-advisory) · **Contact:** hello@klaradvisory.de

---

## What it is

Klar connects people from any country who want a German **Ausbildung** (paid vocational training) with German training companies that cannot fill their places.

- **Candidates use Klar for free.** A short check tells them straight away whether they meet the basic rules, then an AI-drafted, human-reviewed readiness report, a month-by-month plan, matched public listings, and a German CV and cover letter. The site and emails are in English, German, Spanish, French and Portuguese. Reports are reviewed in English and machine-translated after approval, with a note saying so.
- **Training companies pay**, and only when a placement moves forward: a staged fee at contract signing, at start, and after probation. Candidates are never charged (§ 296a SGB III).
- **Candidates are shared only with separate consent**, pseudonymised, and only after two human steps: a consultant approves the report and proposes each introduction.

Why the model changed from a paid consumer kit to B2B2C, and what was kept: [docs/11](docs/11_b2b2c_business_model.md), the decision record [docs/adr/0001](docs/adr/0001-redesign-in-place-for-b2b2c.md), and the compliance amendment [docs/12](docs/12_b2b2c_compliance_amendment.md). Brand and logo rules: [docs/brand](docs/brand/README.md).

The engineering problems this repo is actually about: keeping a non-deterministic model inside a validated output contract, making the human-oversight gate structural instead of advisory, keeping AI out of the decisions that rules can make (eligibility, shortlisting, fees), keeping personal data out of third-party traces, and sharing candidate data with employers only with consent, pseudonymised, behind two human steps.

---

## Status

Live and pre-revenue (December 2026). The candidate check, review dashboard, employer portal and pipeline console are deployed; Klar is looking for its first pilot training companies. No placements, revenue or user numbers are claimed — see [What is measured, and what is not](#what-is-measured-and-what-is-not).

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
| Testing | 309 passing, 6 skipped (backend, offline); 74% coverage; ruff lint clean; frontend production build (incl. type-check) clean — see [Testing](#testing) |
| Evaluation evidence | Methodology and measured/not-measured boundaries documented in [docs/evaluation.md](docs/evaluation.md) |

---

## Live surfaces

- **Candidates:** https://klaradvisory.de and the check at `/diagnostic` (apex redirects to `www`)
- **Training companies:** `/employers`, a 30-minute intro call via Cal.com, and the invite-only portal at `/portal`
- **Backend API:** https://klar-backend-ko6m.onrender.com — free tier, so the first request after idle can cold-start slowly

---

## How it works

**Candidate side (free)**

1. The check starts with one question: Ausbildung or not. University and work-visa applicants are pointed to Make it in Germany and can join a waitlist.
2. Stage 1 asks no name or email: age, country, school-leaving certificate, German level (and whether it is certified), target occupation, start date. It ends with an instant rule-based answer (`POST /api/intake/precheck`, `services/eligibility.py`). Under-18s stop here and nothing is stored.
3. Stage 2 covers the details that matter to a training company (German course, driving licence where the trade needs it, region flexibility, passport, how the first months are funded, education, experience), then contact details and processing consent.
4. Claude (`claude-sonnet-4-6`) scores six weighted dimensions and drafts a readiness score (0–100), a month-by-month roadmap and three recommendations. The result is stored as `pending`; nothing reaches the candidate yet.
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
- Anthropic SDK 0.109.1 — raw SDK, not LangChain; wrapped with LangSmith 0.8.16 for tracing via EU endpoint (`eu.api.smith.langchain.com`)
- Supabase Python SDK 2.31.0 (PostgreSQL, EU, Dublin `eu-west-1`)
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
- Supabase (PostgreSQL, EU, Dublin `eu-west-1`)
- Consultant alerts ("new report pending review") go by email through Resend to `CONSULTANT_EMAIL`; an n8n webhook is optional (`N8N_WEBHOOK_URL`)
- Resend (transactional email from `hello@klaradvisory.de`)
- Cal.com (intro calls for training companies)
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
│   │   ├── intake.py               # occupation list + instant eligibility precheck
│   │   ├── diagnostic.py           # full check -> AI draft -> pending review
│   │   ├── admin.py                # review dashboard API
│   │   ├── regulatory.py           # regulatory-change monitoring (admin)
│   │   ├── pipeline_admin.py       # employers, places, pool, introductions, fees
│   │   └── employer.py             # employer portal API (invite-token auth)
│   ├── services/                   # Business logic
│   ├── models/                     # Pydantic schemas
│   ├── tests/                      # pytest suite (309 passing, 6 skipped)
│   ├── pyproject.toml              # ruff + coverage configuration
│   ├── requirements.txt            # runtime dependencies
│   └── requirements-dev.txt        # lint + coverage tooling
├── frontend/                       # Next.js App Router
│   └── app/
│       ├── page.tsx                # Landing page
│       ├── diagnostic/             # Candidate check (Ausbildung-only, eligibility first)
│       ├── results/[id]/           # Report, listings, CV + cover letter, introductions consent
│       ├── employers/              # Landing page for training companies
│       ├── portal/                 # Employer portal (invite link)
│       └── admin/                  # Review dashboard + /admin/pipeline console
├── supabase/
│   └── migrations/                 # SQL migration files
├── scripts/
│   └── scan_secrets.sh             # CI secret scan (reports category, never values)
└── docs/                           # Business model, compliance, evaluation, brand
    ├── 11_b2b2c_business_model.md  # current model (01–10 are the original consumer-era docs)
    ├── 12_b2b2c_compliance_amendment.md
    ├── evaluation.md               # Evaluation methodology + evidence boundaries
    └── brand/                      # Wordmark, colours, type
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

Concretely, that control is: a diagnostic is written with `status = "pending"` and the API refuses to serve candidate-facing results until a consultant approves it. That is a property of the code, verified by tests — not a policy asking a human to remember to check.

The repository treats UC-01 (Germany Readiness Diagnostic) as High Risk under EU AI Act Annex III for design purposes — and, since the B2B2C redesign, the employer shortlist as recruitment and selection under Annex III point 4(a) ([docs/12](docs/12_b2b2c_compliance_amendment.md)), and a GDPR Data Protection Impact Assessment has been drafted. The supporting analysis in [docs/](docs/) documents the technical control, data flows, and self-assessment boundaries described above — conformity assessment, technical documentation outline, DPIA, data flows. It reflects design intent and self-assessment; it has not been reviewed or certified by a regulator, notified body, or lawyer.

### What is measured, and what is not

Being explicit about evidence, since a repository can easily imply more than it has established. The full methodology — what each check proves and, more importantly, what it does not — is in [docs/evaluation.md](docs/evaluation.md).

| Claim | Status |
| --- | --- |
| Backend test suite passes offline | **Measured** — 309 passed, 6 skipped, this repo, 2 December 2026 (Python 3.13) |
| Frontend type-checks and builds | **Measured** — clean `next build` + `tsc --noEmit` |
| Human-review gate is enforced in code | **Measured** — covered by the test suite |
| PII redaction before third-party tracing | **Measured** — covered by `tests/test_trace_redaction.py` |
| Prompt stability across changes | **Measured** — `scripts/check_prompt_drift.py` in CI, 5/5 prompts unchanged |
| Backend lint | **Measured** — `ruff check .` clean (rules `E`, `F`, `W`) |
| Backend test coverage | **Measured** — 74% line+branch (Python 3.13), 2 December 2026; CI floor 60% |
| Backend code formatting | **Not enforced** — `ruff format --check` would reformat 52 of 69 files; deliberately not a gate |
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
python -m pytest tests/ -v          # 309 passed, 6 skipped
python scripts/check_prompt_drift.py # 5/5 prompts unchanged
ruff check .                         # clean
python -m coverage run -m pytest tests/ && python -m coverage report   # 74%
```

Results above verified 2 December 2026 on Python 3.13. The 6 skipped tests are live-API adversarial checks gated behind `KLAR_LIVE_API_TEST=1`; they are skipped by default and in CI so the suite never calls a provider. Note that the gate checks for the variable's *presence*, so CI leaves it unset rather than setting it to `0`.

Coverage is **74%** line-and-branch on Python 3.13 (2 December 2026, command above; September 2026 was 69% on 3.13.9 and 68% on the 3.12 CI runner — expect a similar small gap on CI). CI enforces a floor of 60%, set below both measurements to leave headroom rather than to assert a target. Coverage measures which lines the suite executes, not how well it asserts.

Lint uses ruff with rules `E`, `F`, `W` at line length 140 ([backend/pyproject.toml](backend/pyproject.toml)). `ruff format --check` is **not** a gate and does not currently pass — it would reformat 52 of 69 backend files, which is unrelated churn rather than a correctness fix. Import sorting (`I`) is off for the same reason.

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
