"""Admin: the consultant's review queue (list, read, approve or reject, mark booked)."""

import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from models.schemas import ReviewAction
from database import get_supabase
from datetime import datetime, timezone
from services.db_safety import supabase_guard
from services.admin_auth import require_admin_authorization
from services.notifications import notify_student_approved
from services.redaction import redact_sensitive_text
from services.request_id import get_request_id

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(require_admin_authorization)])


def student_redaction_identifiers(student: dict | None) -> list[str | None]:
    if not student:
        return []
    return [
        student.get("name"),
        student.get("full_name"),
        student.get("email"),
    ]


@router.get("/diagnostics")
def get_pending():
    supabase = get_supabase()
    with supabase_guard("fetching pending diagnostics for review queue"):
        result = supabase.table("diagnostics").select("*, students(*)").eq("status", "pending").order("created_at", desc=False).execute()
    return result.data


@router.get("/diagnostics/{diagnostic_id}")
def get_diagnostic(diagnostic_id: str):
    supabase = get_supabase()
    with supabase_guard("fetching diagnostic detail by id"):
        result = supabase.table("diagnostics").select("*, students(*)").eq("id", diagnostic_id).single().execute()
    return result.data


@router.post("/diagnostics/{diagnostic_id}/review")
def review_diagnostic(diagnostic_id: str, action: ReviewAction, background_tasks: BackgroundTasks):
    supabase = get_supabase()
    with supabase_guard("fetching diagnostic for review"):
        diagnostic = (
            supabase.table("diagnostics")
            .select("id, students(name, full_name, email, preferred_language)")
            .eq("id", diagnostic_id)
            .single()
            .execute()
        )
    if not diagnostic.data:
        raise HTTPException(status_code=404, detail="Diagnostic not found")

    student = (diagnostic.data or {}).get("students") or {}
    redaction_identifiers = student_redaction_identifiers(student)
    sanitized_notes = redact_sensitive_text(
        action.reviewer_notes,
        identifiers=redaction_identifiers,
        redact_name_like=True,
    )
    sanitized_correction_notes = redact_sensitive_text(
        action.reviewer_correction_notes or action.reviewer_notes,
        identifiers=redaction_identifiers,
        redact_name_like=True,
    )
    sanitized_rejection_reason = redact_sensitive_text(
        action.rejection_reason,
        identifiers=redaction_identifiers,
        redact_name_like=True,
    )
    reviewer_decision = action.reviewer_decision or action.status
    with supabase_guard("persisting review decision on diagnostic"):
        supabase.table("diagnostics").update(
            {
                "status": action.status,
                "reviewer_notes": action.reviewer_notes,
                "reviewer_decision": reviewer_decision,
                "reviewer_correction_notes": (action.reviewer_correction_notes or action.reviewer_notes),
                "reviewer_confidence": action.reviewer_confidence,
                "rejection_reason": action.rejection_reason,
                "review_duration_seconds": action.review_duration_seconds,
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", diagnostic_id).execute()

    try:
        supabase.table("ausbildung_matches").update(
            {
                "status": action.status,
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("diagnostic_id", diagnostic_id).execute()
    except Exception as e:
        logger.warning("Failed to update ausbildung_matches status: %s", e)

    with supabase_guard("inserting review audit log entry"):
        supabase.table("audit_log").insert(
            {
                "diagnostic_id": diagnostic_id,
                "action": f"review_{action.status}",
                "actor": "consultant",
                "details": {
                    "notes": sanitized_notes,
                    "reviewer_decision": reviewer_decision,
                    "reviewer_confidence": action.reviewer_confidence,
                    "rejection_reason": sanitized_rejection_reason,
                    "review_duration_seconds": action.review_duration_seconds,
                    "reviewer_correction_notes": sanitized_correction_notes,
                },
            }
        ).execute()

    if action.status == "approved":
        student_name = student.get("name") or student.get("full_name") or ""
        student_email = student.get("email") or ""
        if not student_email:
            logger.warning(
                "Approval for diagnostic %s — student email is empty, notification will be skipped",
                diagnostic_id,
            )
        req_id = get_request_id()
        background_tasks.add_task(
            notify_student_approved,
            diagnostic_id,
            student_name,
            student_email,
            req_id,
            student.get("preferred_language") or "en",
        )

    return {"status": "ok", "message": f"Diagnostic {action.status}"}


@router.post("/diagnostics/{diagnostic_id}/mark-booked")
def mark_booked(diagnostic_id: str):
    supabase = get_supabase()
    with supabase_guard("checking diagnostic exists before marking booked"):
        result = supabase.table("diagnostics").select("id").eq("id", diagnostic_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Diagnostic not found")
    with supabase_guard("marking diagnostic consultation as booked"):
        supabase.table("diagnostics").update(
            {
                "consultation_booked": True,
                "consultation_booked_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", diagnostic_id).execute()
    with supabase_guard("inserting consultation-booked audit log entry"):
        supabase.table("audit_log").insert(
            {
                "diagnostic_id": diagnostic_id,
                "action": "consultation_booked",
                "actor": "consultant",
                "details": {},
            }
        ).execute()
    return {"status": "ok"}


@router.post("/refresh-positions")
def refresh_positions():
    from services.ausbildung_cache import refresh_all_positions

    results = refresh_all_positions()
    return {"status": "ok", "refreshed": results}


@router.get("/diagnostics/{diagnostic_id}/matches")
def get_diagnostic_matches(diagnostic_id: str):
    supabase = get_supabase()
    with supabase_guard("fetching ausbildung matches for diagnostic"):
        result = supabase.table("ausbildung_matches").select("*").eq("diagnostic_id", diagnostic_id).execute()
    return result.data[0] if result.data else None
