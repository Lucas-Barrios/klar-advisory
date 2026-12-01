# B2B2C Business Model
## Klar — reviewed international Ausbildung candidates for German training companies
### December 2026 · Supersedes the €39 consumer model in 05 and 07

---

## 1. The model in one paragraph

Candidates from any country use Klar for free: diagnostic, human review, a month-by-month plan, matched public listings, a German CV and cover letter, and, if they opt in, introductions to German training companies. Training companies pay Klar a staged fee per trainee: at contract signing, at start, and after probation. Klar's revenue therefore depends on outcomes for both sides.

## 2. Why B2B2C, not B2C

| | B2C (old: €39 kit) | B2B2C (now) |
| --- | --- | --- |
| Legal fit | § 296a SGB III: fees for Ausbildung placement, including career advice tied to it, may only be charged to employers | Compliant by design: candidates are never charged |
| Willingness to pay | Low in EUR for candidates from lower-income countries; free official tools exist (Make it in Germany checks) | High: the public Triple Win programme puts employer all-in cost at €8–10k per hire |
| Revenue scale | Year 1 projection €18,720 | Illustrative: 40 starts × €4,500 = €180,000 |
| Differentiation | A score others give away | A vetted international candidate pool (English and Spanish today) with human review |

## 3. Who is who

| Role | Profile | What they get |
| --- | --- | --- |
| **Payer (P1)** | German Mittelstand training companies, 20–500 staff, in hospitality/gastro, skilled trades or logistics, with Ausbildung places unfilled for 2+ cycles | Reviewed shortlist, interviews arranged, pipeline tracked to probation |
| **User (U1)** | 18 or older, from any country, school-leaving certificate, German at A2–B1 or in a course. The check runs in English and Spanish, so Spanish-speaking Latin America remains the first marketing focus | Everything free; optional employer introductions |
| Channel (later) | Language academies preparing students for Ausbildung | Placement outcomes for their students |

## 4. Pricing (pilot hypothesis, to validate)

Default fee schedule per employer, stored in `employers.fee_schedule` (euro cents) and editable per contract:

| Milestone | Default | Trigger in the system |
| --- | --- | --- |
| Training contract signed | €1,000 | Employer or consultant marks `contract_signed` |
| Trainee started | €2,500 | Consultant confirms `started` |
| Probation passed | €1,000 | Consultant confirms `probation_passed` |

The fee event is created by code when the introduction reaches that status (`services/pipeline.py`), never by an LLM. Consultants mark events invoiced, paid or waived in the pipeline console.

## 5. Funnel the product measures

`/api/admin/pipeline/summary` reports, at any time:

- candidates who consented to employer sharing, and how many are eligible;
- introductions that reached each stage (proposed → shared → interested → interviewing → contract signed → visa granted → started → probation passed);
- employers by status (prospect, LOI, active, paused);
- fees due, invoiced, paid and outstanding.

These are the numbers for an investor update and for testing the funnel assumptions in the research doc.

## 6. Validation gates (next 8 weeks)

1. ≥ 5 employer letters of intent at ≥ €3,000 per starter.
2. 300 Spanish diagnostic completions at ≤ €8 acquisition cost each; ≥ 25% at A2 or better.
3. 2 language-academy partners with B1-ready cohorts.
4. ≥ 3 signed training contracts within 12 weeks of the first introductions.

## 7. What changed in the product

- Removed: the Stripe candidate paywall (`routers/payments.py`, its UI, the `stripe` dependency).
- Intake v2 (December 2026): the check is Ausbildung-only. People who want university or a skilled-work visa get a short exit to Make it in Germany and an optional waitlist (`early_access_requests.source = 'intake_exit'`). The first questions ask no name or email and end with a rule-based answer (`POST /api/intake/precheck`). Occupations come from `public.trades`, ordered by `demand_rank`, which is a placeholder until refreshed from BA training-market statistics. Care occupations are seeded inactive pending a decision. The employer-introduction consent moved from the form to the page shown right after submission.
- Added: employer pool consent, trade interest and school-certificate questions; deterministic eligibility and match scoring; employer invite links and portal (`/portal`); consultant pipeline console (`/admin/pipeline`); fee ledger; employer landing page (`/employers`); Spanish as the default language.

## 8. Open questions

- Confirm with a lawyer how §§ 296ff SGB III apply to Klar's exact service, and whether Klar needs anything beyond a trade registration as a private placement agency.
- Decide whether care occupations (nursing) are in scope. They bring the quality seal for fair recruitment of care workers (Gütesiegel) and recognition steps.
- Employer-facing pages are in English; a German version is a pilot requirement.
