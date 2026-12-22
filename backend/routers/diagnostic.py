from fastapi import APIRouter, HTTPException, BackgroundTasks, Header, Request, status
from models.schemas import (
    DiagnosticResponse,
    DocumentFactoryRequest,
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
)
from services.progress_auth import (
    generate_progress_token,
    hash_progress_token,
    verify_progress_token,
)
from services.db_safety import supabase_guard
from services.rate_limiter import limiter
from services.redaction import first_name
from services.request_id import get_request_id
from services.candidate_intake import apply_intake_v2, occupation_display_name
from services.matching_job import run_ausbildung_matching
from services.public_report import public_diagnostic_result
from services.notifications import notify_review_pending
from services.report_translations import SUPPORTED_LANGUAGES, get_or_create_translation
import logging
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
        d = (
            supabase.table("diagnostics")
            .insert(
                {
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
                }
            )
            .execute()
        )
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
        supabase.table("audit_log").insert(
            {
                "diagnostic_id": diagnostic_id,
                "action": "diagnostic_created",
                "actor": "system",
                "details": {
                    "pathway": student.pathway,
                    "employer_sharing_consent": student.employer_sharing_consent,
                },
            }
        ).execute()

        # Capture request_id now — contextvars don't auto-propagate into BackgroundTasks.
        req_id = get_request_id()

        # Tell the consultant a report is waiting (email; optional n8n webhook too).
        background_tasks.add_task(
            notify_review_pending,
            diagnostic_id,
            student.name,
            student.email,
            student.pathway,
            req_id,
            {
                "pathway": student.pathway,
                "country": student.country,
                "german_level": student.german_level,
                "target_occupation": getattr(student, "target_occupation", None),
                "occupation": occupation_display_name(trade),
                "preferred_language": getattr(student, "preferred_language", "en"),
                "overall_score": output.get("overall_score"),
            },
        )

        # Trigger position matching in background for ausbildung pathway
        if student.pathway == "ausbildung":
            background_tasks.add_task(run_ausbildung_matching, diagnostic_id, student_id, student_data, req_id)

        return DiagnosticResponse(
            diagnostic_id=diagnostic_id,
            status="pending",
            message="Your diagnostic is being reviewed. You will receive your results by email once approved.",
            progress_token=progress_token,
        )

    except DiagnosticAIError as e:
        if student_id:
            try:
                supabase.table("students").update({"ai_status": "diagnostic_failed"}).eq("id", student_id).execute()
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


@router.get("/{diagnostic_id}/result")
def get_diagnostic_result(diagnostic_id: str):
    supabase = get_supabase()
    try:
        # Fetch only the student fields the public view actually uses (name + pathway).
        # Email is not returned by public_diagnostic_result; omitting it here enforces
        # data minimisation at the query layer.
        result = (
            supabase.table("diagnostics")
            .select("*, students(name,full_name,pathway,employer_sharing_consent)")
            .eq("id", diagnostic_id)
            .single()
            .execute()
        )
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if not result.data:
        raise HTTPException(status_code=404, detail="Diagnostic not found")
    return public_diagnostic_result(result.data)


@router.get("/{diagnostic_id}/translation")
@limiter.limit("30/hour")
def get_report_translation(request: Request, diagnostic_id: str, lang: str = "en"):
    """The approved report in the candidate's language.

    The English report is what the consultant reviewed. Other languages are
    machine translations made after approval and cached; if a translation
    fails, the English report is returned with translated=false.
    """
    if lang not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=422, detail="Unsupported language")
    supabase = get_supabase()
    try:
        result = (
            supabase.table("diagnostics")
            .select("id, status, summary, next_step_message, roadmap, recommendations, report_translations")
            .eq("id", diagnostic_id)
            .single()
            .execute()
        )
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e
    if not result.data or result.data.get("status") != "approved":
        raise HTTPException(status_code=404, detail="Report not available")
    return get_or_create_translation(supabase, result.data, lang)


@router.get("/{diagnostic_id}/matches")
def get_public_matches(diagnostic_id: str):
    """Public Bundesagentur für Arbeit listings matched to the profile. Free.

    These are informational links to public job-board listings; Klar does not
    introduce the candidate to these employers. Introductions to Klar partner
    employers run through the employer pipeline instead.
    """
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select("id, status").eq("id", diagnostic_id).single().execute()
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if not diagnostic.data or diagnostic.data.get("status") != "approved":
        raise HTTPException(status_code=404, detail="Matches not available")

    with supabase_guard("fetching ausbildung matches for public result page"):
        result = supabase.table("ausbildung_matches").select("*").eq("diagnostic_id", diagnostic_id).execute()

    if not result.data:
        return None

    return {**result.data[0], "matches_unlocked": True, "locked_count": 0}


class ProgressUpdate(BaseModel):
    completed_steps: list[int] = Field(default_factory=list, max_length=24)

    @field_validator("completed_steps")
    @classmethod
    def validate_completed_steps(cls, value: list[int]) -> list[int]:
        if any(step < 0 or step > 24 for step in value):
            raise ValueError("completed steps must be between 0 and 24")
        return sorted(set(value))


@router.patch("/{diagnostic_id}/progress")
def update_progress(
    diagnostic_id: str,
    update: ProgressUpdate,
    authorization: str | None = Header(default=None),
):
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select("id, progress_token_hash").eq("id", diagnostic_id).single().execute()

        if not diagnostic.data:
            raise HTTPException(status_code=404, detail="Diagnostic not found")

        token = extract_bearer_token(authorization)
        if token is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing progress authorization",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not verify_progress_token(
            token,
            (diagnostic.data or {}).get("progress_token_hash"),
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid progress authorization",
            )

        result = supabase.table("diagnostics").update({"completed_steps": update.completed_steps}).eq("id", diagnostic_id).execute()

        if not result.data:
            raise HTTPException(status_code=404, detail="Diagnostic not found")

        return {"status": "ok", "completed_steps": update.completed_steps}
    except HTTPException:
        raise
    except Exception:
        logger.error("Failed to update progress for diagnostic %s", diagnostic_id, exc_info=True)
        raise HTTPException(status_code=500, detail="Could not update progress. Please try again.")


def _require_progress_token(diagnostic: dict | None, authorization: str | None) -> None:
    token = extract_bearer_token(authorization)
    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing progress authorization",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not verify_progress_token(token, (diagnostic or {}).get("progress_token_hash")):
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
        rows = (supabase.table("diagnostics").select("id, student_id, progress_token_hash").eq("id", diagnostic_id).execute()).data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Diagnostic not found")
    diagnostic = rows[0]
    _require_progress_token(diagnostic, authorization)

    now = datetime.now(_tz.utc).isoformat()
    with supabase_guard("updating employer sharing consent"):
        supabase.table("students").update(
            {
                "employer_sharing_consent": update.employer_sharing_consent,
                "employer_sharing_consent_at": now,
                "employer_sharing_consent_version": update.consent_version if update.employer_sharing_consent else None,
            }
        ).eq("id", diagnostic["student_id"]).execute()

    if not update.employer_sharing_consent:
        # Withdrawal stops any introduction that has not reached a contract.
        with supabase_guard("closing open introductions after consent withdrawal"):
            supabase.table("introductions").update(
                {
                    "status": "closed",
                    "closed_reason": "candidate_withdrew_consent",
                    "updated_at": now,
                }
            ).eq("student_id", diagnostic["student_id"]).in_("status", ["proposed", "shared", "interested", "interviewing"]).execute()

    try:
        supabase.table("audit_log").insert(
            {
                "diagnostic_id": diagnostic_id,
                "action": "employer_sharing_consent_" + ("given" if update.employer_sharing_consent else "withdrawn"),
                "actor": "candidate",
                "details": {"consent_version": update.consent_version},
            }
        ).execute()
    except Exception:
        logger.warning("Audit insert for consent change failed (non-blocking)", exc_info=True)
    return {"status": "ok", "employer_sharing_consent": update.employer_sharing_consent}


def _document_student(diagnostic: dict, authorization: str | None) -> dict:
    """Candidate profile for document generation. The surname is included only on
    the candidate's own device (progress token); anyone else holding the link
    gets documents with the first name."""
    student = dict(diagnostic.get("students") or {})
    token = extract_bearer_token(authorization)
    if token is None or not verify_progress_token(token, diagnostic.get("progress_token_hash")):
        student["name"] = first_name(student.get("name") or student.get("full_name")) or ""
        student["full_name"] = student["name"]
    return student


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
def generate_documents_endpoint(
    request: Request,
    diagnostic_id: str,
    body: DocumentFactoryRequest = DocumentFactoryRequest(),
    authorization: str | None = Header(default=None),
):
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select("*, students(*)").eq("id", diagnostic_id).single().execute()
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if (diagnostic.data or {}).get("status") != "approved":
        raise HTTPException(status_code=404, detail="Documents are available once your diagnostic is approved")

    student_data = _document_student(diagnostic.data or {}, authorization)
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
def regenerate_documents_endpoint(
    request: Request,
    diagnostic_id: str,
    body: DocumentFactoryRequest = DocumentFactoryRequest(),
    authorization: str | None = Header(default=None),
):
    supabase = get_supabase()
    try:
        diagnostic = supabase.table("diagnostics").select("*, students(*)").eq("id", diagnostic_id).single().execute()
    except Exception as e:
        raise HTTPException(status_code=404, detail="Diagnostic not found") from e

    if (diagnostic.data or {}).get("status") != "approved":
        raise HTTPException(status_code=404, detail="Documents are available once your diagnostic is approved")

    student_data = _document_student(diagnostic.data or {}, authorization)
    doc_student_id = (diagnostic.data or {}).get("student_id")

    target_keywords: list[dict] = []
    if body.target_position_ids:
        try:
            pos_result = (
                supabase.table("ausbildung_positions").select("refnr, beruf, titel").in_("refnr", body.target_position_ids).execute()
            )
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
