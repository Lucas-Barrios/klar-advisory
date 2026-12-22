# Compliance Amendment for the B2B2C Model
## Amends: 02 (EU AI Act conformity), 04 (DPIA), 06 (data flows and subject rights)
### December 2026 · Self-assessment, not legal advice

Sharing candidate profiles with employers changes Klar's risk profile. This document records what changed and which controls the code enforces. Like the earlier documents, it is a design self-assessment and has not been reviewed by a lawyer or regulator.

---

## 1. EU AI Act

**Change:** Klar now supports the *recruitment and selection* of people for Ausbildung places. That is the use case in Annex III point 4(a), in addition to the education use case (point 3) already assumed in doc 02. Treat the system as high-risk under 4(a) for design purposes.

**Design response:**

| Requirement area | Control in the code |
| --- | --- |
| Human oversight (Art 14) | No candidate reaches an employer without two human steps: approval of the diagnostic, then a consultant proposing **and** sharing the introduction (`proposed` is invisible to employers; only `admin` can move to `shared`). |
| No automated selection | Eligibility (`services/eligibility.py`) and match scoring (`services/matching.py`) are deterministic rules with reason codes. The LLM output (readiness score) is one input, already human-approved. The ranking only suggests; a consultant decides. |
| Transparency to deployers | Employers see the match reasons for each candidate (`match_reasons`) and that the readiness score was reviewed. |
| Record-keeping (Art 12) | Every pipeline transition, token issue/revoke, consent change and fee event writes an `audit_log` row with actor and employer/introduction ids. |
| Bias monitoring | Eligibility rules use no nationality, sex or age except the minimum age of 18. Add disaggregated outcome monitoring (by country, age band) once there are enough introductions. |

Open point: the date high-risk obligations apply is under political discussion in the EU; check the current timeline before scaling.

## 2. GDPR — DPIA amendment

**New processing:** disclosure of a pseudonymised candidate profile to a third party (the training company).

| Item | Decision |
| --- | --- |
| Legal basis | Separate, optional consent, Art 6(1)(a) (`students.employer_sharing_consent`, with timestamp and the version of the consent text). It is not bundled with the diagnostic consent. |
| Withdrawal (Art 7(3)) | One click on the results page (`PATCH /api/diagnostic/{id}/pool-consent`, authorised by the candidate's progress token). Withdrawal closes all introductions not yet at contract and hides the profile from employers immediately. Consent is re-checked when a consultant shares an introduction. |
| Data minimisation | Employers see first name, country, age, German and English level, German course enrolment, education, field of study, experience, trade interest, timeline, reviewed readiness scores, match score and reasons, and the consultant's note. Candidates who accepted the first consent text are shown with only the fields it named. They never see surname, email, phone, financial situation or the financial score. Contact runs through the consultant. |
| Recipients | Only employers with an active, unexpired, unrevoked invite token, and only for introductions shared with them. Employers cannot see each other's data (tested). |
| Storage | Unchanged: Supabase EU region; new tables have RLS with service-role-only access. |
| Retention | 24 months after last activity, as for all candidate data. Deleting the candidate deletes their introductions; the employer's fee record stays without a link to the person. |

Also fixed in the same migration: the `ausbildung_matches` table was readable with the public anon key; that policy is dropped.

## 3. Placement law (Germany)

- § 296a SGB III: for Ausbildung placement, fees may only be charged to employers. Klar charges candidates nothing; the Stripe candidate paywall was removed.
- Fees are recorded only against employers (`fee_events.employer_id`), at milestones written into the employer's contract.
- To confirm with a lawyer: registration duties as a private placement agency, and the boundary between general information and individual legal services under the Legal Services Act (RDG). Klar's documents and portal state that Klar does not provide legal advice.

## 4. Documents to update before launch

- Privacy policy: new recipient category (training companies), the employer-sharing purpose, withdrawal route.
- Terms: candidate side free; employer terms as a separate contract.
- Employer data processing terms: employers become independent controllers for profiles they receive; agree confidentiality and no onward sharing.
