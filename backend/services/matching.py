"""Deterministic candidate-to-position match scoring.

Ranks pool candidates for an employer's training place so a consultant can
decide whom to propose. Scores are additive and every point comes with a
reason code, so the ranking can be explained to the candidate, the employer and
an auditor. No LLM is involved.

Weights (sum to 100) are starting assumptions; tune them against real
introduction outcomes once there is data.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date

from services.eligibility import german_level_index

WEIGHT_GERMAN = 40
WEIGHT_TRADE = 30
WEIGHT_READINESS = 20
WEIGHT_TIMING = 10

# Months until a candidate expects to be able to move, by stated timeline.
TIMELINE_MONTHS = {"6_months": 6, "1_year": 12, "2_years_plus": 24}


@dataclass(frozen=True)
class MatchResult:
    score: int
    reasons: list[str] = field(default_factory=list)
    blockers: list[str] = field(default_factory=list)

    @property
    def blocked(self) -> bool:
        return bool(self.blockers)

    def as_dict(self) -> dict:
        return {"score": self.score, "reasons": list(self.reasons), "blockers": list(self.blockers)}


def _months_between(start: date, end: date) -> int:
    return (end.year - start.year) * 12 + (end.month - start.month)


def score_match(
    student: dict,
    diagnostic: dict | None,
    position: dict,
    *,
    today: date | None = None,
) -> MatchResult:
    today = today or date.today()
    score = 0
    reasons: list[str] = []
    blockers: list[str] = []

    # German: the hardest constraint for an Ausbildung visa and for employers.
    gap = german_level_index(position.get("min_german_level") or "B1") - german_level_index(
        student.get("german_level")
    )
    if gap <= 0:
        score += WEIGHT_GERMAN
        reasons.append("german_meets_requirement")
    elif gap == 1:
        score += WEIGHT_GERMAN // 2
        reasons.append("german_one_level_below")
    else:
        blockers.append("german_two_or_more_levels_below")

    # Trade interest.
    interests = student.get("trade_interests") or []
    cluster = position.get("trade_cluster")
    if cluster and cluster in interests:
        score += WEIGHT_TRADE
        reasons.append("trade_interest_matches")
    elif not interests:
        score += WEIGHT_TRADE // 3
        reasons.append("trade_interest_unknown")
    else:
        reasons.append("trade_interest_differs")

    # Human-reviewed readiness score.
    overall = (diagnostic or {}).get("overall_score")
    if isinstance(overall, (int, float)):
        score += round(max(0, min(100, overall)) * WEIGHT_READINESS / 100)
        reasons.append("readiness_score_applied")

    # Timing: can the candidate realistically arrive before the start date?
    start = position.get("start_date")
    if isinstance(start, str) and start:
        try:
            start = date.fromisoformat(start[:10])
        except ValueError:
            start = None
    months_needed = TIMELINE_MONTHS.get(student.get("timeline") or "", 12)
    if isinstance(start, date):
        if _months_between(today, start) >= months_needed:
            score += WEIGHT_TIMING
            reasons.append("timeline_fits_start_date")
        else:
            reasons.append("start_date_earlier_than_candidate_timeline")
    else:
        score += WEIGHT_TIMING // 2
        reasons.append("start_date_unknown")

    if blockers:
        score = 0
    return MatchResult(score=min(100, score), reasons=reasons, blockers=blockers)
