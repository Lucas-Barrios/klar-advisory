"""Deterministic employer-pool eligibility.

Decides whether an approved candidate may be shown to employers. This is a
rule check, not a judgement: it runs in code so it is explainable, testable and
identical for every candidate (EU AI Act Annex III 4(a) context — the AI never
decides who is shortlisted; a consultant does, inside these rules).

The thresholds are business assumptions to validate with employers, not legal
requirements. Keep them in one place.
"""

from __future__ import annotations

from dataclasses import dataclass, field

GERMAN_LEVELS: tuple[str, ...] = ("none", "A1", "A2", "B1", "B2", "C1", "C2")

TRADE_CLUSTERS: tuple[str, ...] = (
    "hospitality",
    "skilled_trades",
    "logistics",
    "care",
    "other",
)

# Pool entry: candidates still learning German can enter at A2 so employers see
# them early; the position's own minimum (usually B1) is applied in matching.
POOL_MIN_GERMAN_LEVEL = "A2"
MIN_AGE = 18  # minors need guardian involvement; out of scope for the pool
AGE_FLAG_ABOVE = 35  # not a bar for Ausbildung, but worth a consultant's look


def german_level_index(level: str | None) -> int:
    """Return the CEFR position of a level; unknown values count as 'none'."""
    try:
        return GERMAN_LEVELS.index(level or "none")
    except ValueError:
        return 0


@dataclass(frozen=True)
class EligibilityResult:
    eligible: bool
    failed: list[str] = field(default_factory=list)
    flags: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {"eligible": self.eligible, "failed": list(self.failed), "flags": list(self.flags)}


def evaluate_pool_eligibility(student: dict, diagnostic: dict | None) -> EligibilityResult:
    """Check every pool rule and report all failures, not just the first."""
    failed: list[str] = []
    flags: list[str] = []

    if not student.get("employer_sharing_consent"):
        failed.append("no_employer_sharing_consent")

    if student.get("pathway") != "ausbildung":
        failed.append("pathway_not_ausbildung")

    if not diagnostic or diagnostic.get("status") != "approved":
        failed.append("diagnostic_not_approved")

    if german_level_index(student.get("german_level")) < german_level_index(POOL_MIN_GERMAN_LEVEL):
        failed.append("german_below_pool_minimum")

    if student.get("has_school_leaving_certificate") is False:
        failed.append("no_school_leaving_certificate")
    elif student.get("has_school_leaving_certificate") is None:
        flags.append("school_leaving_certificate_unconfirmed")

    age = student.get("age")
    if age is not None and age < MIN_AGE:
        failed.append("under_minimum_age")
    elif age is not None and age > AGE_FLAG_ABOVE:
        flags.append("age_above_typical_range")

    if not student.get("trade_interests"):
        flags.append("no_trade_interest_given")

    if student.get("german_course_enrolled") is False and german_level_index(
        student.get("german_level")
    ) < german_level_index("B1"):
        flags.append("below_b1_and_not_in_course")

    return EligibilityResult(eligible=not failed, failed=failed, flags=flags)


# ---------------------------------------------------------------------------
# Intake precheck: the instant answer after the first questions of the form.
# Stateless and PII-free (no name, no email). Uses the same thresholds as the
# pool rules above so the form never promises what the pool would refuse.
# ---------------------------------------------------------------------------
PrecheckStatus = str  # "met" | "in_progress" | "missing" | "unconfirmed"


@dataclass(frozen=True)
class PrecheckItem:
    code: str
    status: PrecheckStatus

    def as_dict(self) -> dict:
        return {"code": self.code, "status": self.status}


@dataclass(frozen=True)
class PrecheckResult:
    verdict: str  # "ready" | "on_track" | "not_yet" | "too_young"
    items: list[PrecheckItem]
    target_german_level: str

    def as_dict(self) -> dict:
        return {
            "verdict": self.verdict,
            "items": [i.as_dict() for i in self.items],
            "target_german_level": self.target_german_level,
        }


def evaluate_intake_precheck(
    *,
    age: int | None,
    has_school_leaving_certificate: bool | None,
    german_level: str | None,
    german_certified: bool | None,
    trade_min_german_level: str | None = None,
) -> PrecheckResult:
    """Classify the four requirements training companies ask for.

    Verdicts:
      too_young  -> under MIN_AGE; the form stops and stores nothing.
      not_yet    -> a requirement is missing (no school certificate, German below
                    the pool minimum). The candidate still gets a plan.
      on_track   -> nothing missing, but German is below the trade's level or the
                    level is not certified yet.
      ready      -> everything met.
    """
    target = trade_min_german_level or "B1"
    items: list[PrecheckItem] = []

    if age is not None and age < MIN_AGE:
        items.append(PrecheckItem("age", "missing"))
        return PrecheckResult("too_young", items, target)
    items.append(PrecheckItem("age", "met" if age is not None else "unconfirmed"))

    if has_school_leaving_certificate is True:
        items.append(PrecheckItem("school_certificate", "met"))
    elif has_school_leaving_certificate is False:
        items.append(PrecheckItem("school_certificate", "missing"))
    else:
        items.append(PrecheckItem("school_certificate", "unconfirmed"))

    level = german_level_index(german_level)
    if level < german_level_index(POOL_MIN_GERMAN_LEVEL):
        items.append(PrecheckItem("german_level", "missing"))
    elif level < german_level_index(target):
        items.append(PrecheckItem("german_level", "in_progress"))
    else:
        items.append(PrecheckItem("german_level", "met"))

    if level >= german_level_index("A1"):
        items.append(PrecheckItem("german_certificate", "met" if german_certified else "unconfirmed"))

    statuses = {i.status for i in items}
    if "missing" in statuses:
        verdict = "not_yet"
    elif statuses - {"met"}:
        verdict = "on_track"
    else:
        verdict = "ready"
    return PrecheckResult(verdict, items, target)
