"""Introduction pipeline: allowed status transitions, who may make them, and
which transitions create an employer fee event.

Pure functions only; routers persist the result.
"""

from __future__ import annotations

from typing import Literal

Actor = Literal["admin", "employer"]

STATUSES: tuple[str, ...] = (
    "proposed",
    "shared",
    "interested",
    "declined",
    "interviewing",
    "contract_signed",
    "visa_granted",
    "started",
    "probation_passed",
    "closed",
)

TERMINAL = frozenset({"declined", "probation_passed", "closed"})

# from-status -> {to-status: actors allowed}
_TRANSITIONS: dict[str, dict[str, frozenset[str]]] = {
    "proposed": {"shared": frozenset({"admin"})},
    "shared": {
        "interested": frozenset({"employer", "admin"}),
        "declined": frozenset({"employer", "admin"}),
    },
    "interested": {
        "interviewing": frozenset({"employer", "admin"}),
        "declined": frozenset({"employer", "admin"}),
    },
    "interviewing": {
        "contract_signed": frozenset({"employer", "admin"}),
        "declined": frozenset({"employer", "admin"}),
    },
    # Visa, arrival and probation are verified by a consultant before they count.
    "contract_signed": {"visa_granted": frozenset({"admin"})},
    "visa_granted": {"started": frozenset({"admin"})},
    "started": {"probation_passed": frozenset({"admin"})},
}

# Status -> timestamp column set when the status is reached.
TIMESTAMP_FIELD = {
    "shared": "shared_at",
    "interested": "employer_decision_at",
    "declined": "employer_decision_at",
    "contract_signed": "contract_signed_at",
    "visa_granted": "visa_granted_at",
    "started": "started_at",
    "probation_passed": "probation_passed_at",
}

FEE_MILESTONES: tuple[str, ...] = ("contract_signed", "started", "probation_passed")

DEFAULT_FEE_SCHEDULE_CENTS = {
    "contract_signed": 100_000,
    "started": 250_000,
    "probation_passed": 100_000,
}

# Statuses an employer can see. "proposed" is internal until a consultant shares it.
EMPLOYER_VISIBLE = frozenset(set(STATUSES) - {"proposed"})


class TransitionError(ValueError):
    pass


def check_transition(current: str, target: str, actor: Actor) -> None:
    """Raise TransitionError unless `actor` may move an introduction to `target`."""
    if target not in STATUSES:
        raise TransitionError(f"unknown status '{target}'")
    if target == "closed":
        if actor != "admin":
            raise TransitionError("only a consultant can close an introduction")
        if current in TERMINAL:
            raise TransitionError(f"introduction is already {current}")
        return
    allowed = _TRANSITIONS.get(current, {})
    if target not in allowed:
        raise TransitionError(f"cannot move from '{current}' to '{target}'")
    if actor not in allowed[target]:
        raise TransitionError(f"'{actor}' cannot move an introduction to '{target}'")


def fee_amount_cents(milestone: str, fee_schedule: dict | None) -> int | None:
    """Fee due for a milestone, or None if the milestone carries no fee."""
    if milestone not in FEE_MILESTONES:
        return None
    schedule = fee_schedule or DEFAULT_FEE_SCHEDULE_CENTS
    value = schedule.get(milestone, DEFAULT_FEE_SCHEDULE_CENTS[milestone])
    try:
        amount = int(value)
    except (TypeError, ValueError):
        amount = DEFAULT_FEE_SCHEDULE_CENTS[milestone]
    return max(0, amount)


def summarize_fees(fee_events: list[dict]) -> dict:
    """Totals in euro cents per status."""
    totals = {"due": 0, "invoiced": 0, "paid": 0, "waived": 0}
    for event in fee_events:
        status = event.get("status", "due")
        if status in totals:
            totals[status] += int(event.get("amount_eur_cents") or 0)
    totals["outstanding"] = totals["due"] + totals["invoiced"]
    return totals


FUNNEL_ORDER: tuple[str, ...] = (
    "proposed",
    "shared",
    "interested",
    "interviewing",
    "contract_signed",
    "visa_granted",
    "started",
    "probation_passed",
)


def reached_counts(introductions: list[dict]) -> dict[str, int]:
    """How many introductions ever reached each funnel stage.

    Progressing introductions count for every stage up to their current one.
    Declined or closed ones count up to the furthest stage their timestamps prove.
    """
    counts = {stage: 0 for stage in FUNNEL_ORDER}
    for intro in introductions:
        status = intro.get("status")
        if status in FUNNEL_ORDER:
            furthest = FUNNEL_ORDER.index(status)
        else:
            furthest = 0
            for stage in FUNNEL_ORDER[1:]:
                field = TIMESTAMP_FIELD.get(stage)
                if field and intro.get(field) and stage != "declined":
                    furthest = max(furthest, FUNNEL_ORDER.index(stage))
            # An employer decision timestamp on a declined intro proves it was shared.
            if intro.get("employer_decision_at") or intro.get("shared_at"):
                furthest = max(furthest, FUNNEL_ORDER.index("shared"))
        for stage in FUNNEL_ORDER[: furthest + 1]:
            counts[stage] += 1
    return counts
