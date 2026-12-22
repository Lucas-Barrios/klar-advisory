"""Persistence for introduction transitions and the employer-facing candidate view."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import HTTPException

from services.db_safety import supabase_guard
from services.pipeline import (
    TIMESTAMP_FIELD,
    TransitionError,
    check_transition,
    fee_amount_cents,
)
from services.redaction import first_name, redact_sensitive_text

logger = logging.getLogger(__name__)

# Version of the consent text (`pool.outBody` in frontend/lib/i18n) that names
# every field on the employer card. Candidates who agreed to the first text have
# no version; employers see only what that text named.
FULL_CARD_CONSENT_VERSION = 2


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_introduction(supabase, introduction_id: str) -> dict:
    with supabase_guard("loading introduction"):
        rows = (supabase.table("introductions").select("*").eq("id", introduction_id).execute()).data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Introduction not found")
    return rows[0]


def apply_transition(
    supabase,
    introduction: dict,
    target: str,
    *,
    actor: str,
    note: str | None = None,
    closed_reason: str | None = None,
    employer: dict | None = None,
) -> dict:
    """Validate and persist a status change; create the fee event if one is due.

    Returns the updated introduction fields plus `fee_event` (or None).
    """
    current = introduction.get("status", "proposed")
    try:
        check_transition(current, target, actor)  # type: ignore[arg-type]
    except TransitionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    now = _now()
    update: dict = {"status": target, "updated_at": now}
    ts_field = TIMESTAMP_FIELD.get(target)
    if ts_field:
        update[ts_field] = now
    if note:
        update["employer_note" if actor == "employer" else "consultant_note"] = note[:2000]
    if target == "closed":
        update["closed_reason"] = (closed_reason or "unspecified")[:500]

    # Compare-and-set on the current status: if another request moved this
    # introduction first, nothing is updated and no second fee is recorded.
    with supabase_guard("updating introduction status"):
        result = supabase.table("introductions").update(update).eq("id", introduction["id"]).eq("status", current).execute()
    if not (result.data or []):
        raise HTTPException(status_code=409, detail="Introduction changed in the meantime; reload and retry")

    fee_event = None
    if employer is None and fee_amount_cents(target, None) is not None:
        with supabase_guard("loading employer fee schedule"):
            rows = (supabase.table("employers").select("id, fee_schedule").eq("id", introduction["employer_id"]).execute()).data or []
        employer = rows[0] if rows else {}
    amount = fee_amount_cents(target, (employer or {}).get("fee_schedule"))
    if amount is not None:
        fee_event = {
            "introduction_id": introduction["id"],
            "employer_id": introduction["employer_id"],
            "milestone": target,
            "amount_eur_cents": amount,
            "status": "due",
        }
        with supabase_guard("recording employer fee event"):
            supabase.table("fee_events").insert(fee_event).execute()

    try:
        supabase.table("audit_log").insert(
            {
                "action": f"introduction_{target}",
                "actor": actor,
                "employer_id": introduction.get("employer_id"),
                "introduction_id": introduction["id"],
                "diagnostic_id": introduction.get("diagnostic_id"),
                "details": {
                    "from": current,
                    "to": target,
                    "note": redact_sensitive_text(note, redact_name_like=True) if note else None,
                    "fee_cents": amount,
                },
            }
        ).execute()
    except Exception:
        logger.warning("Audit insert for introduction transition failed (non-blocking)", exc_info=True)

    return {**introduction, **update, "fee_event": fee_event}


def employer_candidate_card(student: dict, diagnostic: dict | None, introduction: dict) -> dict:
    """Pseudonymised candidate profile for employers.

    No surname, email, phone or free-text financial details. Contact runs
    through the Klar consultant, who arranges interviews.

    Fields that the candidate's consent text did not name are left empty.
    """
    diagnostic = diagnostic or {}
    full = (student.get("employer_sharing_consent_version") or 0) >= FULL_CARD_CONSENT_VERSION
    return {
        "introduction_id": introduction.get("id"),
        "position_id": introduction.get("position_id"),
        "status": introduction.get("status"),
        "match_score": introduction.get("match_score") if full else None,
        "match_reasons": (introduction.get("match_reasons") or []) if full else [],
        "consultant_note": introduction.get("consultant_note") if full else None,
        "employer_note": introduction.get("employer_note"),
        "shared_at": introduction.get("shared_at"),
        "candidate": {
            "first_name": first_name(student.get("name") or student.get("full_name")) or "Candidate",
            "country": student.get("country"),
            "age": student.get("age") if full else None,
            "german_level": student.get("german_level"),
            "german_course_enrolled": student.get("german_course_enrolled") if full else None,
            "english_level": student.get("english_level") if full else None,
            "education_level": student.get("education_level"),
            "field_of_study": student.get("field_of_study") if full else None,
            "work_experience_years": student.get("work_experience_years") if full else None,
            "trade_interests": (student.get("trade_interests") or []) if full else [],
            "timeline": student.get("timeline") if full else None,
        },
        "readiness": {
            "overall_score": diagnostic.get("overall_score"),
            "language": diagnostic.get("language_score"),
            "education": diagnostic.get("education_score"),
            "pathway_fit": diagnostic.get("pathway_fit_score"),
            "timeline": diagnostic.get("timeline_score"),
            "documentation": diagnostic.get("documentation_score"),
            "reviewed_at": diagnostic.get("reviewed_at"),
        },
    }
