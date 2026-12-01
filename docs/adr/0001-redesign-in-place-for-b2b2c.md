# ADR 0001 — Redesign the existing repository for B2B2C instead of starting a new one

**Status:** Accepted · 1 December 2026
**Context:** Klar moves from a consumer model (candidates pay €39 for an Application Kit) to B2B2C (candidates are free; German training companies pay staged placement fees). See [11_b2b2c_business_model.md](../11_b2b2c_business_model.md).

## Decision

Keep `klar-advisory` and evolve it on a branch with additive migrations. Do not start a new repository.

## What was assessed

| Area | State before the redesign | Reusable for B2B2C? |
| --- | --- | --- |
| Human review gate enforced in the API | Built, tested | Yes. The core of the employer trust story |
| AI diagnostic + versioned prompts/rubrics + drift check | Built, tested | Yes. Becomes the qualification layer |
| Evaluation harness, statistical comparison, review log | Built | Yes. Needed for EU AI Act Annex III 4(a) evidence |
| Observability: AI cost/latency telemetry, request IDs, PII redaction in traces | Built, tested | Yes, unchanged |
| Security: rate limiting, hashed progress tokens, admin auth audit, secret scan in CI | Built, tested | Yes. Same pattern reused for employer tokens |
| Supabase schema with RLS, EU region | Built | Yes. Extended with new tables, no renames |
| Document factory (German CV + Anschreiben), BA listings matcher | Built | Yes. Now free for candidates |
| Stripe candidate paywall | Built, test mode only | **No.** Removed (§ 296a SGB III) |
| Compliance docs (AI Act, DPIA, data flows) | Drafted | Yes, amended for employer sharing |
| Next.js 16 frontend | Built, ES/EN toggle | Yes. Paywall removed, two new surfaces added |

About 70% of the backend is cross-cutting infrastructure the new model still needs. The stack (Next.js + FastAPI + Supabase) has no limit that blocks a two-sided product.

## Why not a new repository

- It would discard 241 tests, CI, the evaluation evidence and the commit history. That history is evidence of engineering quality for employers and investors.
- The only real gain would be cleaner names (`students` → `candidates`). That is cosmetic, and table renames would risk breaking production data.
- Deployments (Vercel, Render), the domain and environment setup carry over unchanged.

## Consequences

- `public.students` stays the candidate profile table; code and UI say "candidate". A rename can follow later behind a view if it is ever worth it.
- New tables: `employers`, `employer_access_tokens`, `training_positions`, `introductions`, `fee_events` (migration `20261201120000_b2b2c_employer_pipeline.sql`).
- Employer authentication uses hashed invite tokens (same pattern as progress tokens). Upgrade path: Supabase Auth magic links once there are more than a handful of employer users.
- Matching and eligibility are deterministic code, not LLM calls. That keeps shortlisting explainable and testable (see the compliance amendment).
