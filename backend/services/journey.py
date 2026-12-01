"""Candidate journey: the eight stops from the homepage, computed deterministically.

Stops: check → review → shortlist → interview → contract → visa → day_one → probation.

The position comes from facts, never from the LLM: the diagnostic review status
and the furthest status any of the candidate's introductions has reached. A
preparation checklist (what training companies ask for before a shortlist) is
derived from the profile; a few manual items can be ticked by the candidate.

The output carries codes only. It is served on the public result link, so it
never names employers or positions; the frontend owns the wording.
"""

from __future__ import annotations

from services.eligibility import evaluate_pool_eligibility, german_level_index

STOPS: tuple[str, ...] = (
    "check", "review", "shortlist", "interview", "contract", "visa", "day_one", "probation",
)

# Furthest introduction status -> index of the last stop that is done.
# "proposed" is internal (a consultant's suggestion the company has not seen),
# so to the candidate it is still the shortlist stop.
_DONE_THROUGH = {
    "shared": STOPS.index("shortlist"),
    "interested": STOPS.index("shortlist"),
    "interviewing": STOPS.index("shortlist"),
    "contract_signed": STOPS.index("contract"),
    "visa_granted": STOPS.index("visa"),
    "started": STOPS.index("day_one"),
    "probation_passed": STOPS.index("probation"),
}
_PROGRESS_ORDER = ("proposed", "shared", "interested", "interviewing",
                   "contract_signed", "visa_granted", "started", "probation_passed")

# Tasks the candidate may tick. Profile-driven tasks are not tickable, so a
# self-reported tick can never make someone look pool-eligible.
MANUAL_TASKS: frozenset[str] = frozenset({
    "certificate_translation", "documents", "first_months_costs", "passport",
})


def furthest_introduction_status(introductions: list[dict]) -> str | None:
    """Furthest live status. Declined or closed introductions never move a candidate back."""
    best = -1
    for intro in introductions or []:
        status = intro.get("status")
        if status in _PROGRESS_ORDER:
            best = max(best, _PROGRESS_ORDER.index(status))
    return _PROGRESS_ORDER[best] if best >= 0 else None


def _shortlist_detail(student: dict, diagnostic_status: str) -> str:
    eligibility = evaluate_pool_eligibility(student, {"status": diagnostic_status})
    failed = set(eligibility.failed)
    if "no_employer_sharing_consent" in failed:
        return "needs_consent"
    if failed - {"no_employer_sharing_consent"}:
        return "needs_preparation"
    return "matching"


def _interview_detail(furthest: str | None) -> str:
    return {"interested": "company_interested", "interviewing": "interviewing"}.get(furthest or "", "with_company")


def preparation_tasks(student: dict, trade: dict | None, completed_tasks: list[str] | None) -> list[dict]:
    """What to have ready before companies see the profile.

    status: done | in_progress | todo. `manual` marks tasks the candidate ticks.
    """
    ticked = set(completed_tasks or [])
    tasks: list[dict] = []

    def add(key: str, status: str, manual: bool = False, **meta) -> None:
        if manual and key in ticked:
            status = "done"
        tasks.append({"key": key, "status": status, "manual": manual, **meta})

    target = (trade or {}).get("min_german_level") or "B1"
    level = student.get("german_level") or "none"
    if german_level_index(level) >= german_level_index(target):
        add("german_level", "done", current=level, target=target)
    elif student.get("german_course_enrolled"):
        add("german_level", "in_progress", current=level, target=target)
    else:
        add("german_level", "todo", current=level, target=target)

    certified = student.get("german_certified")
    add("german_certificate", "done" if certified else "todo")

    has_cert = student.get("has_school_leaving_certificate")
    if has_cert is False:
        add("finish_school", "todo")
    else:
        add("certificate_translation", "todo", manual=True)

    passport = student.get("passport_valid")
    if passport is None:  # not asked (v1 form): let the candidate confirm it
        add("passport", "todo", manual=True)
    else:
        tasks.append({"key": "passport", "status": "done" if passport else "todo", "manual": False})

    if (trade or {}).get("needs_driving_licence"):
        add("driving_licence", "done" if student.get("driving_licence") else "todo")

    add("documents", "todo", manual=True)
    add("first_months_costs", "todo", manual=True)
    return tasks


def build_journey(
    *,
    diagnostic_status: str,
    student: dict,
    introductions: list[dict] | None = None,
    completed_tasks: list[str] | None = None,
    trade: dict | None = None,
) -> dict:
    furthest = furthest_introduction_status(introductions or [])

    if diagnostic_status != "approved":
        done_through = STOPS.index("check")
    elif furthest in _DONE_THROUGH:
        done_through = _DONE_THROUGH[furthest]
    else:
        done_through = STOPS.index("review")

    current_index = min(done_through + 1, len(STOPS) - 1)
    finished = done_through == len(STOPS) - 1
    current = STOPS[current_index]

    detail: str | None = None
    if not finished:
        if current == "review":
            detail = "in_review"
        elif current == "shortlist":
            detail = _shortlist_detail(student, diagnostic_status)
        elif current == "interview":
            detail = _interview_detail(furthest)

    stops = []
    for i, key in enumerate(STOPS):
        if i <= done_through:
            state = "done"
        elif i == current_index and not finished:
            state = "current"
        else:
            state = "upcoming"
        stops.append({"key": key, "state": state})

    return {
        "current_stop": None if finished else current,
        "detail": detail,
        "stops": stops,
        "preparation": preparation_tasks(student, trade, completed_tasks),
    }
