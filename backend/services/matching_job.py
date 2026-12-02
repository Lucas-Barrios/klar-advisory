"""Background job: match a new candidate to open training positions.

Runs after the diagnostic is saved. Failure is recorded in audit_log and never
affects the candidate's report.
"""

from __future__ import annotations

import logging

from database import get_supabase
from services.diagnostic_versions import MATCH_PROMPT_VERSION
from services.request_id import set_request_id

logger = logging.getLogger(__name__)


def run_ausbildung_matching(
    diagnostic_id: str,
    student_id: str,
    student_data: dict,
    request_id: str | None = None,
) -> None:
    if request_id:
        set_request_id(request_id)
    supabase = get_supabase()
    try:
        # Imported here so the API starts even if the matcher's model client cannot.
        from agents.ausbildung_matcher import match_positions

        match_result = match_positions(student_data, diagnostic_id=diagnostic_id, student_id=student_id)
        supabase.table("ausbildung_matches").insert(
            {
                "diagnostic_id": diagnostic_id,
                "matched_positions": match_result.get("matches", []),
                "reasoning_summary": match_result.get("overall_summary", ""),
                "status": "pending",
                "match_prompt_version": MATCH_PROMPT_VERSION,
            }
        ).execute()
    except Exception as exc:
        logger.warning("Position matching failed (non-blocking): %s", type(exc).__name__)
        try:
            supabase.table("audit_log").insert(
                {
                    "diagnostic_id": diagnostic_id,
                    "action": "ausbildung_matching_failed",
                    "actor": "system",
                    "details": {"error_type": type(exc).__name__},
                }
            ).execute()
        except Exception:
            pass
