import logging
import os
from datetime import datetime, timezone
from typing import Literal

import httpx
from services.email_templates import regulatory_update_email
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database import get_supabase
from services.admin_auth import require_admin_authorization
from services.db_safety import supabase_guard
from services.regulatory_monitor import process_all_sources
from services.request_id import get_request_id

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(require_admin_authorization)])


@router.post("/regulatory/check-now")
def trigger_regulatory_check():
    try:
        results = process_all_sources()
    except Exception:
        logger.error("Regulatory check failed", exc_info=True)
        raise HTTPException(status_code=500, detail="Regulatory check failed")
    return {
        "sources_checked": len(results),
        "changes_detected": sum(1 for r in results if r.get("changed")),
        "errors": sum(1 for r in results if "error" in r),
    }


@router.get("/regulatory/pending")
def list_pending_changes():
    supabase = get_supabase()
    with supabase_guard("fetching pending regulatory changes"):
        result = supabase.table("regulatory_changes").select("*").eq("review_status", "pending").order("detected_at", desc=True).execute()
    return result.data


class RegulatoryReviewAction(BaseModel):
    action: Literal["approve", "reject"]


@router.post("/regulatory/{change_id}/review")
def review_regulatory_change(change_id: str, body: RegulatoryReviewAction):
    supabase = get_supabase()
    now = datetime.now(timezone.utc).isoformat()

    with supabase_guard("fetching regulatory change for review"):
        result = supabase.table("regulatory_changes").select("*").eq("id", change_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Regulatory change not found")

    change = result.data

    if body.action == "reject":
        with supabase_guard("rejecting regulatory change"):
            supabase.table("regulatory_changes").update(
                {
                    "review_status": "rejected",
                    "reviewed_by": "admin",
                    "reviewed_at": now,
                }
            ).eq("id", change_id).execute()
        return {"status": "ok", "action": "rejected"}

    # approve
    with supabase_guard("approving regulatory change"):
        supabase.table("regulatory_changes").update(
            {
                "review_status": "approved",
                "reviewed_by": "admin",
                "reviewed_at": now,
            }
        ).eq("id", change_id).execute()

    pathway_tag = change.get("pathway_tag")
    summary = change.get("summary", "")

    # Query diagnostics whose student pathway matches the change's pathway_tag.
    # students!inner forces an inner join so rows without a linked student are excluded.
    with supabase_guard("fetching diagnostics matching pathway for regulatory alert"):
        diag_result = (
            supabase.table("diagnostics").select("id, students!inner(email, name, pathway)").eq("students.pathway", pathway_tag).execute()
        )
    diagnostics = diag_result.data or []

    resend_key = os.getenv("RESEND_API_KEY")
    from_addr = os.getenv("RESEND_FROM_EMAIL", "hello@klaradvisory.de")
    message = regulatory_update_email(summary=summary)
    req_id = get_request_id()
    alerts_sent = 0

    for diag in diagnostics:
        diagnostic_id = diag.get("id")
        student = diag.get("students") or {}
        email = student.get("email") or ""

        if not email or "@" not in email:
            logger.warning(
                "Skipping regulatory alert for diagnostic %s — no valid email",
                diagnostic_id,
            )
            continue

        if not resend_key:
            logger.warning("RESEND_API_KEY not set — skipping regulatory alert")
            continue

        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": f"Klar <{from_addr}>",
                    "reply_to": os.getenv("RESEND_REPLY_TO", "hello@klaradvisory.de"),
                    "to": [email],
                    "subject": message.subject,
                    "html": message.html,
                    "text": message.text,
                },
                timeout=10.0,
            )
            if resp.status_code >= 400:
                logger.warning(
                    "Regulatory alert email failed: status=%s body=%s diagnostic=%s",
                    resp.status_code,
                    resp.text[:200],
                    diagnostic_id,
                )
                continue
        except Exception as exc:
            logger.warning(
                "Regulatory alert email error for diagnostic %s: %s",
                diagnostic_id,
                exc,
            )
            continue

        try:
            supabase.table("alerts_sent").insert(
                {
                    "change_id": change_id,
                    "diagnostic_id": diagnostic_id,
                    "sent_at": now,
                    "request_id": req_id,
                }
            ).execute()
            alerts_sent += 1
        except Exception as exc:
            logger.warning(
                "Failed to log alerts_sent for diagnostic %s: %s",
                diagnostic_id,
                exc,
            )

    return {"status": "ok", "action": "approved", "alerts_sent": alerts_sent}
