# Evaluation Methodology and Evidence Boundaries

**Last verified:** September 2026 · **Repository:** `klar-advisory` · **Backend:** Python 3.13.9 (CI: 3.12) · **Frontend:** Node 22

---

## 1. Purpose and evidence policy

This document exists because a repository can easily imply more evidence than it has. It separates four categories that are routinely conflated:

| Category | What it means here |
| --- | --- |
| **Deterministic code-level checks** | Automated checks that run offline with no provider credentials. Repeatable by anyone who clones the repo. |
| **Model-output and human-review quality** | Whether the AI's recommendations are actually good, and whether human reviewers catch what they should. |
| **Operational measurements** | Live behaviour of the deployed system — latency, error rates, cost, uptime. |
| **Deployment and business outcomes** | Adoption, revenue, conversion, and user impact. |

**The core policy of this document:** an implemented control and a passing test prove that the *code behaves as specified*. They do not prove that the *model output is correct*, that the *system performs well in production*, or that the *product is commercially validated*. Klar has substantial evidence in the first category and, deliberately, publishes none in the last.

Nothing in this document is a legal compliance determination. See [Compliance posture](../README.md#compliance-posture).

---

## 2. Deterministic and automated checks

These are the checks that exist in the repository and pass as of the date above. Each row states what it proves and — more importantly — what it does not.

### 2.1 Backend test suite

**Result:** `241 passed, 6 skipped, 54 subtests passed` (offline, no provider credentials).

The 6 skipped tests are live-API adversarial checks gated behind `KLAR_LIVE_API_TEST=1`. They are skipped by default and in CI, so the suite never calls a provider.

| Area | Test module | What it proves | What it does not prove |
| --- | --- | --- | --- |
| Prompt injection resistance | `test_prompt_injection.py` (26) | The parsing and validation layer rejects the injection payloads in the fixture set | That the model resists injection attempts not in the fixture set, or in live use |
| Document regeneration | `test_document_regeneration.py` (32) | Regeneration honours facts, placeholders, and error paths as specified | That generated CVs and cover letters are *good* |
| Security blockers | `test_security_blockers.py` (25) | Auth, admin-token, and access-control paths refuse unauthorised requests | That the deployed configuration is hardened |
| Diagnostic edge cases | `test_diagnostic_agent_edge_cases.py` (18) | Malformed and boundary AI responses raise typed errors, not `KeyError` | That the score is *correct* for those profiles |
| Evaluation service | `test_evaluation_service.py` (16) | The evaluation scaffolding computes what it claims | That the scaffolding has been run against real labelled data |
| Trace redaction | `test_trace_redaction.py` (14) | Named PII fields are stripped before third-party tracing; unredacted content still reaches Anthropic (the intended asymmetry) | That *every* possible PII shape is caught — redaction is field-list based |
| Regulatory review | `test_regulatory_review.py` (14) | The pending→approved review transition is enforced | That reviewers make good decisions |
| Regulatory monitor | `test_regulatory_monitor.py` (14) | Monitoring logic handles its inputs and failure paths | Live regulatory coverage |
| Alerting | `test_alerting.py` (14) | Error-rate alerting fires and falls back to `audit_log` when the primary sink fails | That alerts reach a human in production |
| Statistical evaluation | `test_statistical_evaluation.py` (13) | Significance, power, and saturation warnings behave correctly, including the "significant but negligible" case | That any experiment has actually been run |
| DB safety | `test_db_safety.py` (12) | Destructive-operation guards hold | Production database safety |
| Request correlation | `test_request_correlation.py` (9) | `X-Request-ID` propagates through the middleware and into logs | Live traceability |
| Payment error disclosure | `test_payment_error_disclosure.py` (8) | Stripe failures return sanitised errors without leaking provider internals | That live Stripe webhooks behave identically |
| Refusal behaviour | `test_refusal_behavior.py` (7) | Refusals and invalid AI responses map to the correct HTTP status | Live refusal rates |
| Job description fetch | `test_fetch_job_description.py` (7) | External-fetch parsing and failure handling | Bundesagentur für Arbeit availability |
| Edge-case profiles | `test_edge_case_profiles.py` (7) | Borderline scores do not bypass the review gate | Scoring accuracy at the boundary |
| Observability | `test_ai_observability.py` (5), `test_diagnostic_observability.py` (6) | Usage events are built without prompt content; cost maths is correct | That the published cost model matches Anthropic's live billing |

### 2.2 Prompt-drift verification

**Result:** 4/4 prompts unchanged.

```
[OK] diagnostic  version=germany_diagnostic_prompt_v3
[OK] match       version=ausbildung_match_prompt_v1
[OK] document    version=document_factory_prompt_v2
[OK] regenerate  version=document_factory_regenerate_prompt_v2
```

`scripts/check_prompt_drift.py` hashes each prompt and fails CI if the text changed without a corresponding version bump in `services/diagnostic_versions.py`.

**Proves:** a prompt cannot be edited silently — a change forces an explicit, reviewable version bump (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
**Does not prove:** that the new prompt is *better*, or that scoring calibration survived the change. Only a re-run evaluation could show that, and no labelled set exists (§3).

### 2.3 Schema validation

Every AI response is parsed through Pydantic models in `models/ai_outputs.py` and `models/schemas.py`, with defensive JSON parsing in `services/ai_parse.py` that raises typed errors rather than `KeyError`.

**Proves:** structurally invalid model output cannot reach the database or a student — it fails closed.
**Does not prove:** that structurally *valid* output is factually correct. A well-formed wrong answer passes validation.

### 2.4 Human-review status gate

A diagnostic is written with `status = "pending"` (`routers/diagnostic.py`), and the API refuses to serve student-facing results until a consultant approves it. `routers/admin.py` and `routers/regulatory.py` implement the approval transition.

**Proves:** the oversight gate is a property of the code, not a process instruction — covered by the test suite, including borderline scores in `test_edge_case_profiles.py`.
**Does not prove:** anything about review *quality*. See §3.

### 2.5 Payment and webhook error handling

`test_payment_error_disclosure.py` covers Stripe Checkout and webhook failure paths.

**Proves:** provider errors are sanitised before reaching the client; internals are not disclosed.
**Does not prove:** live payment reliability. All Stripe interaction in the suite is mocked.

### 2.6 PII and trace redaction

`services/trace_redaction.py`, covered by `test_trace_redaction.py` (14 tests).

**Proves:** the enumerated PII fields (name, email-adjacent fields, phone, address, employer, financial situation, location) are stripped before spans reach LangSmith, and that the redaction does not mutate the object sent to Anthropic.
**Does not prove:** exhaustive PII coverage. Redaction is field-list based, so a new PII-bearing field added to the schema is not automatically redacted — this is a known maintenance obligation, not an automatic guarantee.

### 2.7 Frontend build and type-check

**Result:** `next build` succeeds (12 routes generated), `npx tsc --noEmit` exits 0, Node 22.

**Proves:** the frontend compiles and type-checks cleanly.
**Does not prove:** runtime correctness, accessibility, or browser behaviour. There is no frontend test suite.

### 2.8 Backend lint

**Result:** `ruff check .` passes (ruff 0.14.4, rules `E`, `F`, `W`, line length 140; config in [backend/pyproject.toml](../backend/pyproject.toml)).

**Proves:** no unused imports, undefined names, unused locals, or runaway lines in backend Python.
**Does not prove:** style consistency across the codebase. `ruff format --check` is **not** enabled and currently **does not pass** — it would reformat 45 of 58 backend files. Enabling it is a deliberate future decision, not an existing gate. Import sorting (`I`) is likewise not enabled, for the same reason.

### 2.9 Coverage

**Result:** **69%** line-and-branch coverage (2,523 statements, 598 branches) on Python 3.13.9, and **68%** on the Python 3.12 CI runner — the gap is version-dependent branch execution, not a difference in the tests. Measured September 2026 with:

```bash
cd backend && python -m coverage run -m pytest tests/ && python -m coverage report
```

Operator scripts in `scripts/` are omitted (they run manually against live services and the offline suite cannot reach them); `tests/` and `venv/` are omitted as usual. No application module is excluded to inflate the number.

CI enforces a floor of **60%**, set below both measurements to leave headroom rather than to assert a target.

**Proves:** which lines and branches the offline suite executes.
**Does not prove:** test quality. Coverage measures execution, not assertion strength. The lowest-covered modules are `services/langsmith_evaluators.py` (0% — exercised only against live LangSmith), `routers/early_access.py` (43%), `routers/payments.py` (45%), and `services/statistical_evaluation.py` (56%).

---

## 3. Human review and model quality

The **mechanism** of human review is implemented and tested (§2.4). The **quality** of that review, and of the model output it reviews, is not measured.

The following are explicitly **not measured**. No labelled dataset, reviewer panel, or participant cohort exists for Klar:

| | Status |
| --- | --- |
| Live model-output quality | **Not measured** |
| Factual accuracy of recommendations | **Not measured** |
| Reviewer agreement / inter-rater reliability | **Not measured** — there is one reviewer, so agreement is undefined |
| Usefulness to students or professionals | **Not measured** |
| Hallucination rate in live use | **Not measured** (see the partial exception below) |
| Fairness or subgroup performance | **Not measured** — notable given the system scores people by nationality-adjacent and financial attributes |
| Consistency across model versions | **Not measured** — prompt drift is detected, output drift is not |

**Partial exception — URL hallucination.** `scripts/measure_url_hallucination_rate.py` classifies generated URLs as withheld (NULL), safe-domain, or invented. One offline sample run is recorded in [url_hallucination_report.json](url_hallucination_report.json). This is a **single sample on one URL-shaped output field**, not a continuous production metric and not a general hallucination rate. It should not be cited as the latter.

**Evaluation scaffolding exists but has not been run against labelled data.** `services/evaluation.py`, `services/statistical_evaluation.py`, `services/langsmith_evaluators.py`, and `scripts/run_evaluation.py` are implemented and unit-tested. That is infrastructure readiness, not a result. See also [eval_review_log.md](eval_review_log.md), [failure_examples.md](failure_examples.md), and [known_limitations.md](known_limitations.md).

---

## 4. Operational metrics

### Implemented telemetry (verified in code)

`services/ai_observability.py` builds an `ai_usage_events` row per AI call containing model, prompt version, input/output tokens, total tokens, estimated cost, and `latency_ms`. `build_usage_event` deliberately excludes prompt content — verified by `test_ai_observability.py::test_build_usage_event_excludes_prompt_fields`.

| Signal | Status |
| --- | --- |
| Token usage and estimated cost | **Implemented** and unit-tested; the cost model is a local pricing table, not reconciled against provider billing |
| Latency per AI call (`latency_ms`) | **Implemented** — persisted per call; no aggregate published |
| Model and prompt version tracking | **Implemented** — recorded per event; enforced by prompt-drift CI |
| Provider retries | **Implemented** — `Anthropic(max_retries=2)` on all four call sites; retry counts are not separately recorded |
| Request correlation (`X-Request-ID`) | **Implemented** and tested end-to-end through middleware into logs |
| Error-rate alerting | **Implemented** and tested, including fallback to `audit_log` when the primary sink fails |
| Rate-limit events | **Implemented** via slowapi; not aggregated into a metric |
| Deployment health / cold start | **Not measured** — the backend runs on a free Render tier, so the first request after idle cold-starts. This is a known characteristic, stated qualitatively; it has not been timed. |

### The distinction that matters

- **Implemented telemetry:** the code writes the events described above. Verified.
- **Locally tested behaviour:** the tests confirm those events are shaped correctly. Verified.
- **Live measurements:** **none published.** Rows exist in the deployed database, but no analysis has been run over them and no figure derived from them is published in this repository.
- **Production SLOs:** **none defined.** There is no uptime target, latency budget, error-rate threshold, or monitoring dashboard.

**No live operational figures are published in this repository.** Where a number appears anywhere in this repo, it comes from an offline run whose command is stated.

---

## 5. Reproducible commands

Every command below runs offline. None requires provider credentials, and none calls a provider.

```bash
# Backend — tests, prompt drift, lint, coverage
cd backend
pip install -r requirements.txt -r requirements-dev.txt
python -m pytest tests/ -v
python scripts/check_prompt_drift.py
ruff check .
python -m coverage run -m pytest tests/
python -m coverage report

# Frontend — install, build, type-check
cd ../frontend
npm ci
npm run build
npx tsc --noEmit
```

**Build ordering is load-bearing.** `npx tsc --noEmit` must run *after* `npm run build`. `next build` generates the typed-routes definitions in `.next/types` that application code imports; running the standalone type-check first fails on missing generated types. CI preserves this order.

**Live tests stay off.** The 6 live-API tests require `KLAR_LIVE_API_TEST=1` *and* `ANTHROPIC_API_KEY`. Neither is set locally by default nor in CI, so the suite cannot reach a provider. Running them costs real API calls and is not part of any gate.

---

## 6. Future measurement plan

This section describes what *would* close the gaps in §3 and §4. **None of it has been done.** It is a plan, not a record.

1. **Build a labelled evaluation set.** Collect diagnostics with explicit, informed consent for evaluation use, separate from the consent given for the diagnostic itself. Pseudonymise before the set leaves the production boundary. Document retention and deletion.
2. **Recruit independent reviewers.** At least two reviewers per item, independent of the person who built the system, rating factual accuracy, usefulness, and pathway appropriateness against a written rubric.
3. **Measure reviewer agreement.** Report Cohen's or Fleiss' κ. Agreement is currently undefined because there is a single reviewer — this is the first thing that must change for any quality claim to be meaningful.
4. **Record the full context per item.** Model version, prompt version, latency, input/output tokens, estimated cost, retry count, and error category — the telemetry in §4 already captures most of this per call.
5. **Publish the protocol, not just the result.** Sample size, dates, inclusion and exclusion criteria, rubric, reviewer instructions, and limitations. A percentage without a protocol is not evidence.
6. **Test subgroup performance explicitly.** Given that the system scores people on nationality-adjacent, educational, and financial attributes, aggregate accuracy is insufficient. Fairness must be measured per pathway and per origin group, or not claimed.
7. **Monitor drift after every model or prompt change.** Prompt-drift detection (§2.2) catches the *input* changing. A held-out set re-scored on each version would catch the *output* changing.
8. **Publish nothing personal.** No personal data, no raw diagnostic outputs, no reviewer identities. Aggregates and redacted examples only.

---

## 7. Current evidence table

| Claim | Status | Basis |
| --- | --- | --- |
| Backend test suite passes offline | **Measured** | `241 passed, 6 skipped`, September 2026, Python 3.13.9 |
| Prompt stability across changes | **Measured** | `check_prompt_drift.py` — 4/4 unchanged, enforced in CI |
| Backend lint passes | **Measured** | `ruff check .` clean (`E`, `F`, `W`) |
| Backend code formatting | **Not enforced** | `ruff format --check` does not pass; deliberately not a gate |
| Backend coverage | **Measured** | 69% (Python 3.13.9) / 68% (Python 3.12 CI), September 2026; CI floor 60% |
| Frontend builds and type-checks | **Measured** | `next build` (12 routes) + `tsc --noEmit` clean, Node 22 |
| Human-review gate enforced in code | **Measured** | Status gate in API layer, covered by the test suite |
| PII redaction before third-party tracing | **Measured** | `test_trace_redaction.py`, 14 tests — field-list based, not exhaustive |
| Token/cost/latency telemetry | **Implemented** | Written per AI call; **no aggregate measured or published** |
| URL hallucination rate | **Partially measured** | One offline sample run, one output field — not a production metric |
| Live model output quality | **Not measured** | Scaffolding exists; no labelled data |
| Factual accuracy of recommendations | **Not measured** | — |
| Reviewer agreement | **Not measured** | Single reviewer; agreement undefined |
| Live hallucination rate | **Not measured** | — |
| Fairness / subgroup performance | **Not measured** | — |
| Uptime | **Not measured** | No SLO, no monitoring dashboard |
| Latency in production | **Not measured** | Per-call `latency_ms` persisted; never aggregated |
| Cold-start behaviour | **Not measured** | Known qualitatively (free Render tier); never timed |
| User growth, revenue, conversion, business impact | **Not measured** | No commercial validation is claimed |

**Nothing in this repository is production-proven.** The deployed surface is public and functional; it has not been operated at scale, and no operational or business outcome has been measured.
