from fastapi import APIRouter, HTTPException, BackgroundTasks, Header, Request, status
from models.schemas import (
    DiagnosticResponse,
    DocumentFactoryRequest,
    GermanLevel,
    INTAKE_V2_FIELDS,
    PoolConsentUpdate,
    StudentProfileInput,
)
from agents.germany_diagnostic import DiagnosticAIError, run_diagnostic
from agents.document_factory import DocumentAIError
from database import get_supabase
from pydantic import BaseModel, Field, field_validator
from services.ai_observability import (
    AI_MODEL,
    AI_PROVIDER,
    REQUEST_TYPE_DOCUMENT_FACTORY,
    build_usage_event,
    persist_usage_event,
    safe_error_type,
    usage_event_with_context,
)
from services.admin_auth import extract_bearer_token
from services.diagnostic_versions import (
    DIAGNOSTIC_PROMPT_VERSION,
    DIAGNOSTIC_RUBRIC_VERSION,
    MATCH_PROMPT_VERSION,
)
from services.progress_auth import (
    generate_progress_token,
    hash_progress_token,
)
from services.db_safety import supabase_guard
from services.candidate_access import candidate_token_valid, issue_access_token
from services.candidate_email import access_link_email, approval_email, results_link, send_email
from services.journey import MANUAL_TASKS, build_journey
from services.trades import active_trades, find_trade
from services.rate_limiter import limiter
from services.request_id import get_request_id, set_request_id
import httpx
import logging
import os
import time

logger = logging.getLogger(__name__)

router = APIRouter()


def record_ai_usage(
    supabase,
    usage_event: dict | None,
    *,
    diagnostic_id: str | None,
    student_id: str | None,
) -> bool:
    if not usage_event:
        return False
    event = usage_event_with_context(
        usage_event,
        diagnostic_id=diagnostic_id,
        student_id=student_id,
    )
    return persist_usage_event(supabase, event)


def apply_intake_v2(student_data: dict, supabase) -> dict | None:
    """Normalise intake-v2 fields in place before the students insert.

    - Unset v2 fields are removed, so v1 submissions never reference columns
      that may not exist yet.
    - The chosen occupation must be an active trade; its cluster becomes the
      candidate's trade interest (deterministic, used by matching).

    Returns the matched trade (or None) so the caller can give the agent its
    German occupation name without storing it on the student row.
    """
    for key in INTAKE_V2_FIELDS:
        if student_data.get(key) is None:
            student_data.pop(key, None)

    slug = student_data.get("target_occupation")
    if not slug:
        return None
    trade = find_trade(slug, active_trades(supabase))
    if trade is None:
        student_data.pop("target_occupation", None)
        return None
    student_data["trade_interests"] = [trade["trade_cluster"]]
    return trade


@router.post("/", response_model=DiagnosticResponse)
@limiter.limit("5/hour")
def create_diagnostic(request: Request, student: StudentProfileInput, background_tasks: BackgroundTasks):
    if not student.consent_given:
        raise HTTPException(
            status_code=422,
            detail="Submission rejected: data processing consent is required.",
        )

    supabase = get_supabase()
    student_id = None
    diagnostic_id = None
    ai_usage_event = None
    usage_logged = False
    try:
        from datetime import datetime, timezone as _tz
        student_data = student.model_dump(mode="json")
        if student_data.get("consent_timestamp") is None:
            student_data["consent_timestamp"] = datetime.now(_tz.utc).isoformat()
        if student_data.get("employer_sharing_consent"):
            student_data["employer_sharing_consent_at"] = datetime.now(_tz.utc).isoformat()
        trade = apply_intake_v2(student_data, supabase)

        # Save student
        s = supabase.table("students").insert(student_data).execute()
        student_id = s.data[0]["id"]

        # Run agent
        agent_input = {**student_data, "target_occupation_beruf": trade["beruf"]} if trade else student_data
        output = run_diagnostic(agent_input)
        ai_usage_event = output.get("_ai_usage")

        # Save diagnostic
        progress_token = generate_progress_token()
        d = supabase.table("diagnostics").insert({
            "student_id": student_id,
            "overall_score": output["overall_score"],
            "language_score": output["language_score"],
            "education_score": output["education_score"],
            "pathway_fit_score": output["pathway_fit_score"],
            "timeline_score": output["timeline_score"],
            "financial_score": output["financial_score"],
            "documentation_score": output["documentation_score"],
            "summary": output["summary"],
            "next_step_message": output.get("next_step_message"),
            "roadmap": output["roadmap"],
            "recommendations": output["recommendations"],
            "raw_output": output.get("raw_output", ""),
            "status": "pending",
            "diagnostic_prompt_version": DIAGNOSTIC_PROMPT_VERSION,
            "diagnostic_rubric_version": DIAGNOSTIC_RUBRIC_VERSION,
            "ai_model": (ai_usage_event or {}).get("model"),
            "progress_token_hash": hash_progress_token(progress_token),
        }).execute()
        diagnostic_id = d.data[0]["id"]
        try:
            usage_logged = record_ai_usage(
                supabase,
                ai_usage_event,
                diagnostic_id=diagnostic_id,
                student_id=student_id,
            )
        except Exception:
            usage_logged = False

        # Audit log
        supabase.table("audit_log").insert({
            "diagnostic_id": diagnostic_id,
            "action": "diagnostic_created",
            "actor": "system",
            "details": {
                "pathway": student.pathway,
                "employer_sharing_consent": student.employer_sharing_consent,
            }
        }).execute()

        # Capture request_id now — contextvars don't auto-propagate into BackgroundTasks.
        req_id = get_request_id()

        # Notify n8n in background
        background_tasks.add_task(
            notify_n8n, diagnostic_id, student.name, student.email, student.pathway, req_id
        )

        # Trigger position matching in background for ausbildung pathway
        if student.pathway == "ausbildung":
            background_tasks.add_task(
                run_ausbildung_matching, diagnostic_id, student_id, student_data, req_id
            )

        return DiagnosticResponse(
            diagnostic_id=diagnostic_id,
            status="pending",
            message="Your diagnostic is being reviewed. You will receive your results by email once approved.",
            progress_token=progress_token,
        )

    except DiagnosticAIError as e:
        if student_id:
            try:
                supabase.table("students").update(
                    {"ai_status": "diagnostic_failed"}
                ).eq("id", student_id).execute()
            except Exception:
                pass
            record_ai_usage(
                supabase,
                e.usage_event,
                diagnostic_id=None,
                student_id=student_id,
            )
        raise HTTPException(
            status_code=502,
            detail="Diagnostic AI service is temporarily unavailable. Please try again later.",
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Diagnostic creation failed", exc_info=True)
        if ai_usage_event and not usage_logged and student_id:
            try:
                record_ai_usage(
                    supabase,
                    ai_usage_event,
                    diagnostic_id=diagnostic_id,
                    student_id=student_id,
                )
            except Exception:
                pass
        raise HTTPException(
            status_code=500,
            detail="Could not create diagnostic. Please try again.",
        ) from e


def public_diagnostic_result(
    record: dict,
    introductions: list[dict] | None = None,
    trade: dict | None = None,
) -> dict:
    diagnostic_id = record.get("id")
    status = record.get("status")
    student = record.get("students") or {}
    display_name = student.get("name") or student.get("full_name")
    # Codes only (no employer or position data): safe on the public link.
    journey = build_journey(
        diagnostic_status=status or "pending",
        student=student,
        introductions=introductions,
        completed_tasks=record.get("completed_tasks"),
        trade=trade,
    )
    if status == "rejected":
        return {
            "diagnostic_id": diagnostic_id,
            "status": "not_available",
            "message": "This diagnostic result is not available.",
        }
    if status == "pending":
        # Pathway and consent let the pending page offer employer introductions
        # right after submission. Neither is contact data.
        return {
            "diagnostic_id": diagnostic_id,
            "status": "pending",
            "message": "Your diagnostic is still under review.",
            "employer_sharing_consent": bool(student.get("employer_sharing_consent")),
            "students": {"pathway": student.get("pathway")},
            "journey": journey,
        }
    return {
        "diagnostic_id": diagnostic_id,
        "id": diagnostic_id,
        "status": status,
        "overall_score": record.get("overall_score"),
        "dimension_scores": {
            "language": record.get("language_score"),
            "education": record.get("education_score"),
            "pathway_fit": record.get("pathway_fit_score"),
            "timeline": record.get("timeline_score"),
            "financial": record.get("financial_score"),
            "documentation": record.get("documentation_score"),
        },
        "summary": record.get("summary"),
        "next_step_message": record.get("next_step_message"),
        "roadmap": record.get("roadmap"),
        "recommendations": record.get("recommendations"),
        "completed_steps": record.get("completed_steps") or [],
        "journey": journey,
        # Candidate features are free (B2B2C: employers pay, candidates never do).
        "matches_unlocked": True,
        "documents_unlocked": True,
        "employer_sharing_consent": bool(student.get("employer_sharing_consent")),
        "student": {
            "name": display_name,
        },
        "students": {
            "name": display_name,
            "full_name": display_name,
            "pathway": student.get("pathway"),
        },
    }


@router.get("/{diagnostic_id}/result")
def get_diagnostic_result(diagnostic_id: str):
    supabase = get_supabase()
    # Only the student fields the public view and the journey need. Email, phone
    # and finances are never selected (data minimisation at the query layer).
    # The v2 list needs migration 20261202120000; fall back to v1 columns.
    result = None
    for columns in (_RESULT_STUDENT_COLUMNS_V2, _RESULT_STUDENT_COLUMNS_V1):
        try:
            result = supabase.table("diagnostics").select(
                f"*, students({columns})"
            ).eq("id", diagnostic_id).single().execute()
            break
        except Exception:
            result = None
    if result is None or not result.data:
        raise HTTPException(status_code=404, detail="Diagnostic not found")

    record = result.data
    student = record.get("students") or {}
    introductions: list[dict] = []
    if record.get("status") == "approved" and record.get("student_id"):
        try:
            introductions = supabase.table("introductions").select("status").eq(
                "student_id", record["student_id"]
            ).execute().data or []
        except Exception:
            logger.warning("introductions unavailable for diagnostic %s", diagnostic_id)
    trade = find_trade(student.get("target_occupation"), active_trades(supabase))
    payload = public_diagnostic_result(record, introductions=introductions, trade=trade)
    if record.get("status") in ("pending", "approved"):
        payload["profile_update"] = latest_profile_update(supabase, record.get("student_id"))
    return payload


_RESULT_STUDENT_COLUMNS_V1 = (
    "name,full_name,pathway,employer_sharing_consent,age,german_level,"
    "has_school_leaving_certificate,german_course_enrolled,trade_interests"
)
_RESULT_STUDENT_COLUMNS_V2 = (
    _RESULT_STUDENT_COLUMNS_V1 + ",german_certified,passport_valid,driving_licence,target_occupation"
)


@router.get("/{diagnostic_id}/matches")
def get_public_matches(diagnostic_id: str):
    """Public Bundesagentur für Arbeit listings matched to the profile. Free.

    These are informational links to public job-board listings; Klar does not
    introduce the candidate to these employers. Introductions to Klar partner
    employers run through the employer pipeline instead.
    """
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select(
            "id, status"
        ).eq("id", diagnostic_id).single().execute()
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if not diagnostic.data or diagnostic.data.get("status") != "approved":
        raise HTTPException(status_code=404, detail="Matches not available")

    with supabase_guard("fetching ausbildung matches for public result page"):
        result = supabase.table("ausbildung_matches").select("*").eq(
            "diagnostic_id", diagnostic_id
        ).execute()

    if not result.data:
        return None

    return {**result.data[0], "matches_unlocked": True, "locked_count": 0}


class ProgressUpdate(BaseModel):
    # Either or both: month steps of the AI plan, and ticked preparation tasks.
    completed_steps: list[int] | None = Field(default=None, max_length=24)
    completed_tasks: list[str] | None = Field(default=None, max_length=12)

    @field_validator("completed_steps")
    @classmethod
    def validate_completed_steps(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        if any(step < 0 or step > 24 for step in value):
            raise ValueError("completed steps must be between 0 and 24")
        return sorted(set(value))

    @field_validator("completed_tasks")
    @classmethod
    def validate_completed_tasks(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        unknown = set(value) - MANUAL_TASKS
        if unknown:
            raise ValueError(f"not a tickable task: {sorted(unknown)}")
        return sorted(set(value))


@router.patch("/{diagnostic_id}/progress")
def update_progress(
    diagnostic_id: str,
    update: ProgressUpdate,
    authorization: str | None = Header(default=None),
):
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select(
            "id, progress_token_hash"
        ).eq("id", diagnostic_id).single().execute()

        if not diagnostic.data:
            raise HTTPException(status_code=404, detail="Diagnostic not found")

        _require_progress_token(diagnostic.data, authorization, supabase)

        changes: dict = {}
        if update.completed_steps is not None:
            changes["completed_steps"] = update.completed_steps
        if update.completed_tasks is not None:
            changes["completed_tasks"] = update.completed_tasks
        if not changes:
            raise HTTPException(status_code=422, detail="Nothing to update")

        result = supabase.table("diagnostics").update(changes).eq("id", diagnostic_id).execute()

        if not result.data:
            raise HTTPException(status_code=404, detail="Diagnostic not found")

        return {"status": "ok", **changes}
    except HTTPException:
        raise
    except Exception:
        logger.error("Failed to update progress for diagnostic %s", diagnostic_id, exc_info=True)
        raise HTTPException(status_code=500, detail="Could not update progress. Please try again.")


def _require_progress_token(diagnostic: dict | None, authorization: str | None, supabase=None) -> None:
    """Device progress token or an unexpired emailed access token (services/candidate_access)."""
    token = extract_bearer_token(authorization)
    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing progress authorization",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not candidate_token_valid(supabase, diagnostic, token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid progress authorization",
        )


@router.patch("/{diagnostic_id}/pool-consent")
def update_pool_consent(
    diagnostic_id: str,
    update: PoolConsentUpdate,
    authorization: str | None = Header(default=None),
):
    """Give or withdraw consent to be shown to employers (GDPR Art 7(3):
    withdrawing must be as easy as giving). Authorised with the progress token
    the candidate received at submission."""
    from datetime import datetime, timezone as _tz

    supabase = get_supabase()
    with supabase_guard("loading diagnostic for pool consent"):
        rows = (
            supabase.table("diagnostics").select("id, student_id, progress_token_hash")
            .eq("id", diagnostic_id).execute()
        ).data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Diagnostic not found")
    diagnostic = rows[0]
    _require_progress_token(diagnostic, authorization, supabase)

    now = datetime.now(_tz.utc).isoformat()
    with supabase_guard("updating employer sharing consent"):
        supabase.table("students").update({
            "employer_sharing_consent": update.employer_sharing_consent,
            "employer_sharing_consent_at": now,
        }).eq("id", diagnostic["student_id"]).execute()

    if not update.employer_sharing_consent:
        # Withdrawal stops any introduction that has not reached a contract.
        with supabase_guard("closing open introductions after consent withdrawal"):
            supabase.table("introductions").update({
                "status": "closed",
                "closed_reason": "candidate_withdrew_consent",
                "updated_at": now,
            }).eq("student_id", diagnostic["student_id"]).in_(
                "status", ["proposed", "shared", "interested", "interviewing"]
            ).execute()

    try:
        supabase.table("audit_log").insert({
            "diagnostic_id": diagnostic_id,
            "action": "employer_sharing_consent_" + ("given" if update.employer_sharing_consent else "withdrawn"),
            "actor": "candidate",
            "details": {},
        }).execute()
    except Exception:
        logger.warning("Audit insert for consent change failed (non-blocking)", exc_info=True)
    return {"status": "ok", "employer_sharing_consent": update.employer_sharing_consent}


def _run_document_op(
    fn,
    supabase,
    diagnostic_id: str,
    doc_student_id: str | None,
    op_name: str,
    op_label: str,
    ai_error_cls,
    request_type: str,
):
    start = time.perf_counter()
    try:
        documents = fn()
        doc_usage = documents.pop("_ai_usage", None)
        if doc_usage:
            try:
                record_ai_usage(
                    supabase,
                    doc_usage,
                    diagnostic_id=diagnostic_id,
                    student_id=doc_student_id,
                )
            except Exception:
                pass
        return documents
    except ai_error_cls as exc:
        logger.error(
            "DocumentAIError in %s [diagnostic=%s error_type=%s]: %s",
            op_name,
            diagnostic_id,
            exc.error_type,
            exc,
            exc_info=True,
        )
        try:
            record_ai_usage(
                supabase,
                build_usage_event(
                    provider=AI_PROVIDER,
                    model=AI_MODEL,
                    request_type=request_type,
                    diagnostic_id=diagnostic_id,
                    student_id=doc_student_id,
                    input_tokens=0,
                    output_tokens=0,
                    latency_ms=int((time.perf_counter() - start) * 1000),
                    success=False,
                    error_type=exc.error_type,
                ),
                diagnostic_id=diagnostic_id,
                student_id=doc_student_id,
            )
        except Exception:
            pass
        raise HTTPException(
            status_code=503,
            detail=f"Document {op_label} is temporarily unavailable. Please try again later.",
        )
    except Exception as exc:
        logger.error(
            "Unexpected error in %s [diagnostic=%s]",
            op_name,
            diagnostic_id,
            exc_info=True,
        )
        try:
            record_ai_usage(
                supabase,
                build_usage_event(
                    provider=AI_PROVIDER,
                    model=AI_MODEL,
                    request_type=request_type,
                    diagnostic_id=diagnostic_id,
                    student_id=doc_student_id,
                    input_tokens=0,
                    output_tokens=0,
                    latency_ms=int((time.perf_counter() - start) * 1000),
                    success=False,
                    error_type=safe_error_type(exc),
                ),
                diagnostic_id=diagnostic_id,
                student_id=doc_student_id,
            )
        except Exception:
            pass
        raise HTTPException(
            status_code=500,
            detail=f"Document {op_label} is temporarily unavailable. Please try again later.",
        )


@router.post("/{diagnostic_id}/generate-documents")
@limiter.limit("10/hour")
def generate_documents_endpoint(request: Request, diagnostic_id: str, body: DocumentFactoryRequest = DocumentFactoryRequest()):
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select(
            "*, students(*)"
        ).eq("id", diagnostic_id).single().execute()
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if (diagnostic.data or {}).get("status") != "approved":
        raise HTTPException(status_code=404, detail="Documents are available once your diagnostic is approved")

    student_data = (diagnostic.data or {}).get("students") or {}
    doc_student_id = (diagnostic.data or {}).get("student_id")

    def _call():
        from agents.document_factory import generate_documents
        return generate_documents(
            student_data,
            diagnostic_id=diagnostic_id,
            student_id=doc_student_id,
            target_language=body.target_language,
        )
    return _run_document_op(
        _call,
        supabase=supabase,
        diagnostic_id=diagnostic_id,
        doc_student_id=doc_student_id,
        op_name="generate_documents",
        op_label="generation",
        ai_error_cls=DocumentAIError,
        request_type=REQUEST_TYPE_DOCUMENT_FACTORY,
    )


@router.post("/{diagnostic_id}/regenerate-documents")
@limiter.limit("10/hour")
def regenerate_documents_endpoint(request: Request, diagnostic_id: str, body: DocumentFactoryRequest = DocumentFactoryRequest()):
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select(
            "*, students(*)"
        ).eq("id", diagnostic_id).single().execute()
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if (diagnostic.data or {}).get("status") != "approved":
        raise HTTPException(status_code=404, detail="Documents are available once your diagnostic is approved")

    student_data = (diagnostic.data or {}).get("students") or {}
    doc_student_id = (diagnostic.data or {}).get("student_id")

    target_keywords: list[dict] = []
    if body.target_position_ids:
        try:
            pos_result = supabase.table("ausbildung_positions").select(
                "refnr, beruf, titel"
            ).in_("refnr", body.target_position_ids).execute()
            target_keywords = pos_result.data or []
        except Exception:
            pass

        if target_keywords:
            from services.ausbildung_cache import fetch_job_description
            for pos in target_keywords:
                refnr = pos.get("refnr")
                if refnr:
                    pos["full_description"] = fetch_job_description(refnr, supabase)

    def _call():
        from agents.document_factory import regenerate_documents
        return regenerate_documents(
            student_data,
            facts=body.facts,
            target_keywords=target_keywords,
            target_language=body.target_language,
            diagnostic_id=diagnostic_id,
            student_id=doc_student_id,
        )
    return _run_document_op(
        _call,
        supabase=supabase,
        diagnostic_id=diagnostic_id,
        doc_student_id=doc_student_id,
        op_name="regenerate_documents",
        op_label="regeneration",
        ai_error_cls=DocumentAIError,
        request_type=REQUEST_TYPE_DOCUMENT_FACTORY,
    )


def run_ausbildung_matching(
    diagnostic_id: str,
    student_id: str,
    student_data: dict,
    request_id: str | None = None,
) -> None:
    import logging as _logging
    _logger = _logging.getLogger(__name__)
    if request_id:
        set_request_id(request_id)
    supabase = get_supabase()
    try:
        from agents.ausbildung_matcher import match_positions
        match_result = match_positions(
            student_data,
            diagnostic_id=diagnostic_id,
            student_id=student_id,
        )
        supabase.table("ausbildung_matches").insert({
            "diagnostic_id": diagnostic_id,
            "matched_positions": match_result.get("matches", []),
            "reasoning_summary": match_result.get("overall_summary", ""),
            "status": "pending",
            "match_prompt_version": MATCH_PROMPT_VERSION,
        }).execute()
    except Exception as e:
        _logger.warning("Position matching failed (non-blocking): %s", type(e).__name__)
        try:
            supabase.table("audit_log").insert({
                "diagnostic_id": diagnostic_id,
                "action": "ausbildung_matching_failed",
                "actor": "system",
                "details": {"error_type": type(e).__name__},
            }).execute()
        except Exception:
            pass


async def notify_student_approved(
    diagnostic_id: str,
    name: str,
    email: str,
    request_id: str | None = None,
) -> None:
    if request_id:
        set_request_id(request_id)
    if not email or "@" not in email:
        logger.warning(
            "Skipping approval email for diagnostic %s — no valid email",
            diagnostic_id,
        )
        return

    # A personal link that also unlocks changes on whatever device opens it.
    token = None
    try:
        token = issue_access_token(get_supabase(), diagnostic_id, "approval_email")
    except Exception:
        logger.warning("Could not issue access token for diagnostic %s; sending plain link", diagnostic_id)
    first_name = name.split()[0] if name else ""
    subject, html_body = approval_email(first_name, results_link(diagnostic_id, token))
    await send_email(email, subject, html_body, kind="approval")


async def notify_n8n(
    diagnostic_id: str,
    name: str,
    email: str,
    pathway: str,
    request_id: str | None = None,
) -> None:
    if request_id:
        set_request_id(request_id)
    webhook = os.getenv("N8N_WEBHOOK_URL")
    logger.info("notify_n8n called for diagnostic %s", diagnostic_id)

    if not webhook:
        logger.warning("N8N_WEBHOOK_URL not set — skipping n8n notification for diagnostic %s", diagnostic_id)
        return

    try:
        async with httpx.AsyncClient(timeout=10) as c:
            response = await c.post(webhook, json={
                "diagnostic_id": diagnostic_id,
                "student_name": name,
                "student_email": email,
                "pathway": pathway,
                "review_url": os.getenv("ADMIN_URL", "http://localhost:3001") + "/admin"
            })
        if response.status_code >= 400:
            logger.warning(
                "n8n webhook returned %s for diagnostic %s",
                response.status_code,
                diagnostic_id,
            )
        else:
            logger.info("n8n webhook succeeded for diagnostic %s (status %s)", diagnostic_id, response.status_code)
    except Exception as exc:
        logger.error("n8n webhook failed for diagnostic %s: %s", diagnostic_id, exc, exc_info=True)


# ---------------------------------------------------------------------------
# Access link by email: manage the results page on any device.
# The response never says whether the email matched (no enumeration of who
# applied), and the work happens in the background so timing does not tell.
# ---------------------------------------------------------------------------
class AccessLinkRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)


@router.post("/{diagnostic_id}/access-link", status_code=202)
@limiter.limit("5/hour")
def request_access_link(
    request: Request,
    diagnostic_id: str,
    body: AccessLinkRequest,
    background_tasks: BackgroundTasks,
):
    background_tasks.add_task(send_access_link_if_match, diagnostic_id, body.email, get_request_id())
    return {"status": "accepted"}


async def send_access_link_if_match(diagnostic_id: str, email: str, request_id: str | None = None) -> None:
    if request_id:
        set_request_id(request_id)
    try:
        supabase = get_supabase()
        record = supabase.table("diagnostics").select("id, students(email)").eq(
            "id", diagnostic_id
        ).single().execute().data or {}
    except Exception:
        return
    stored = ((record.get("students") or {}).get("email") or "").strip().casefold()
    if not stored or stored != email.strip().casefold():
        logger.info("Access link requested for diagnostic %s: no match", diagnostic_id)
        return
    try:
        token = issue_access_token(supabase, diagnostic_id, "email_link")
    except Exception:
        logger.warning("Could not issue access token for diagnostic %s", diagnostic_id)
        return
    subject, html_body = access_link_email(results_link(diagnostic_id, token))
    await send_email(stored, subject, html_body, kind="access_link")


# ---------------------------------------------------------------------------
# Profile update requests: the candidate reports a new German level; a
# consultant confirms it before the profile (and pool eligibility) changes.
# ---------------------------------------------------------------------------
class GermanLevelUpdateRequest(BaseModel):
    german_level: GermanLevel
    certified: bool | None = None


def _public_update(row: dict | None) -> dict | None:
    if not row:
        return None
    return {
        "field": row.get("field"),
        "requested_value": row.get("requested_value"),
        "certified": row.get("certified"),
        "status": row.get("status"),
        "created_at": row.get("created_at"),
    }


def latest_profile_update(supabase, student_id: str | None) -> dict | None:
    """Newest pending or rejected request; approved ones are already in the profile."""
    if not student_id:
        return None
    try:
        rows = supabase.table("profile_update_requests").select(
            "field, requested_value, certified, status, created_at"
        ).eq("student_id", student_id).execute().data or []
    except Exception:
        return None
    rows = [r for r in rows if r.get("status") in ("pending", "rejected")]
    rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
    return _public_update(rows[0]) if rows else None


@router.post("/{diagnostic_id}/profile-updates/german-level", status_code=201)
@limiter.limit("10/hour")
def request_german_level_update(
    request: Request,
    diagnostic_id: str,
    body: GermanLevelUpdateRequest,
    authorization: str | None = Header(default=None),
):
    supabase = get_supabase()
    with supabase_guard("loading diagnostic for profile update"):
        diagnostic = supabase.table("diagnostics").select(
            "id, student_id, progress_token_hash"
        ).eq("id", diagnostic_id).single().execute().data
    if not diagnostic:
        raise HTTPException(status_code=404, detail="Diagnostic not found")
    _require_progress_token(diagnostic, authorization, supabase)
    student_id = diagnostic.get("student_id")

    with supabase_guard("saving profile update request"):
        # One open request per field: a newer one replaces the older one.
        supabase.table("profile_update_requests").update({"status": "superseded"}).eq(
            "student_id", student_id
        ).eq("field", "german_level").eq("status", "pending").execute()
        row = supabase.table("profile_update_requests").insert({
            "diagnostic_id": diagnostic_id,
            "student_id": student_id,
            "field": "german_level",
            "requested_value": body.german_level,
            "certified": body.certified,
            "status": "pending",
        }).execute().data[0]
        supabase.table("audit_log").insert({
            "action": "profile_update_requested",
            "actor": "candidate",
            "diagnostic_id": diagnostic_id,
            "details": {"field": "german_level", "requested_value": body.german_level,
                        "certified": body.certified, "request_id": row.get("id")},
        }).execute()
    return _public_update(row)
