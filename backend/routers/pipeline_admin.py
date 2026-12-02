"""Consultant (admin) endpoints for the B2B2C pipeline:
employers, invite links, training places, the candidate pool, introductions
and the employer fee ledger."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from database import get_supabase
from models.schemas import (
    EmployerCreate,
    EmployerTokenCreate,
    EmployerUpdate,
    FeeEventUpdate,
    IntroductionCreate,
    IntroductionTransition,
    PositionCreate,
    PositionUpdate,
)
from services.admin_auth import require_admin_authorization
from services.db_safety import supabase_guard
from services.eligibility import evaluate_pool_eligibility
from services.employer_auth import generate_employer_token, hash_employer_token
from services.introductions import apply_transition, load_introduction
from services.matching import score_match
from services.pipeline import reached_counts, summarize_fees

router = APIRouter(dependencies=[Depends(require_admin_authorization)])

POOL_STUDENT_FIELDS = (
    "id, created_at, name, country, age, pathway, german_level, english_level, "
    "education_level, field_of_study, work_experience_years, timeline, "
    "employer_sharing_consent, trade_interests, has_school_leaving_certificate, "
    "german_course_enrolled"
)
POOL_DIAGNOSTIC_FIELDS = (
    "id, student_id, status, overall_score, language_score, education_score, "
    "pathway_fit_score, timeline_score, documentation_score, reviewed_at, created_at"
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _one(table: str, row_id: str, label: str, select: str = "*") -> dict:
    supabase = get_supabase()
    with supabase_guard(f"loading {label}"):
        rows = (supabase.table(table).select(select).eq("id", row_id).execute()).data or []
    if not rows:
        raise HTTPException(status_code=404, detail=f"{label.capitalize()} not found")
    return rows[0]


def _audit(action: str, details: dict, *, employer_id=None, introduction_id=None) -> None:
    try:
        get_supabase().table("audit_log").insert({
            "action": action,
            "actor": "consultant",
            "employer_id": employer_id,
            "introduction_id": introduction_id,
            "details": details,
        }).execute()
    except Exception:
        pass


# --------------------------------------------------------------------------- employers
@router.get("/employers")
def list_employers():
    with supabase_guard("listing employers"):
        rows = get_supabase().table("employers").select("*").order("created_at", desc=True).execute()
    return rows.data or []


@router.post("/employers", status_code=201)
def create_employer(body: EmployerCreate):
    payload = body.model_dump(mode="json")
    with supabase_guard("creating employer"):
        result = get_supabase().table("employers").insert(payload).execute()
    employer = (result.data or [payload])[0]
    _audit("employer_created", {"status": payload["status"]}, employer_id=employer.get("id"))
    return employer


@router.patch("/employers/{employer_id}")
def update_employer(employer_id: str, body: EmployerUpdate):
    _one("employers", employer_id, "employer", "id")
    payload = body.model_dump(mode="json", exclude_none=True)
    if not payload:
        raise HTTPException(status_code=422, detail="Nothing to update")
    payload["updated_at"] = _now()
    with supabase_guard("updating employer"):
        result = get_supabase().table("employers").update(payload).eq("id", employer_id).execute()
    _audit("employer_updated", {"fields": sorted(payload)}, employer_id=employer_id)
    return (result.data or [payload])[0]


@router.post("/employers/{employer_id}/tokens", status_code=201)
def issue_employer_token(employer_id: str, body: EmployerTokenCreate = EmployerTokenCreate()):
    """Create an invite link. The raw token is returned once and never stored."""
    _one("employers", employer_id, "employer", "id")
    token = generate_employer_token()
    expires_at = (datetime.now(timezone.utc) + timedelta(days=body.expires_in_days)).isoformat()
    row = {
        "employer_id": employer_id,
        "token_hash": hash_employer_token(token),
        "label": body.label,
        "expires_at": expires_at,
    }
    with supabase_guard("storing employer token hash"):
        result = get_supabase().table("employer_access_tokens").insert(row).execute()
    stored = (result.data or [row])[0]
    _audit("employer_token_issued", {"label": body.label, "expires_at": expires_at}, employer_id=employer_id)
    return {"token_id": stored.get("id"), "token": token, "expires_at": expires_at}


@router.post("/employer-tokens/{token_id}/revoke")
def revoke_employer_token(token_id: str):
    token = _one("employer_access_tokens", token_id, "token", "id, employer_id")
    with supabase_guard("revoking employer token"):
        get_supabase().table("employer_access_tokens").update(
            {"revoked_at": _now()}
        ).eq("id", token_id).execute()
    _audit("employer_token_revoked", {"token_id": token_id}, employer_id=token.get("employer_id"))
    return {"status": "revoked"}


# --------------------------------------------------------------------------- positions
@router.get("/positions")
def list_positions(employer_id: str | None = None):
    query = get_supabase().table("training_positions").select("*")
    if employer_id:
        query = query.eq("employer_id", employer_id)
    with supabase_guard("listing training positions"):
        rows = query.order("created_at", desc=True).execute()
    return rows.data or []


@router.post("/employers/{employer_id}/positions", status_code=201)
def create_position(employer_id: str, body: PositionCreate):
    _one("employers", employer_id, "employer", "id")
    payload = {**body.model_dump(mode="json"), "employer_id": employer_id}
    with supabase_guard("creating training position"):
        result = get_supabase().table("training_positions").insert(payload).execute()
    return (result.data or [payload])[0]


@router.patch("/positions/{position_id}")
def update_position(position_id: str, body: PositionUpdate):
    _one("training_positions", position_id, "position", "id")
    payload = body.model_dump(mode="json", exclude_none=True)
    if not payload:
        raise HTTPException(status_code=422, detail="Nothing to update")
    payload["updated_at"] = _now()
    with supabase_guard("updating training position"):
        result = get_supabase().table("training_positions").update(payload).eq("id", position_id).execute()
    return (result.data or [payload])[0]


# --------------------------------------------------------------------------- pool
def _latest_diagnostics_by_student(student_ids: list[str]) -> dict[str, dict]:
    if not student_ids:
        return {}
    with supabase_guard("loading diagnostics for candidate pool"):
        rows = (
            get_supabase()
            .table("diagnostics")
            .select(POOL_DIAGNOSTIC_FIELDS)
            .in_("student_id", student_ids)
            .order("created_at", desc=True)
            .execute()
        ).data or []
    latest: dict[str, dict] = {}
    for row in rows:
        latest.setdefault(row.get("student_id"), row)
    return latest


def _consenting_candidates() -> list[dict]:
    with supabase_guard("loading consenting candidates"):
        return (
            get_supabase()
            .table("students")
            .select(POOL_STUDENT_FIELDS)
            .eq("employer_sharing_consent", True)
            .order("created_at", desc=True)
            .execute()
        ).data or []


@router.get("/pool")
def get_candidate_pool(include_ineligible: bool = False):
    """Candidates who consented to employer sharing, with the rule check result."""
    students = _consenting_candidates()
    diagnostics = _latest_diagnostics_by_student([s["id"] for s in students])
    pool = []
    for student in students:
        diagnostic = diagnostics.get(student["id"])
        eligibility = evaluate_pool_eligibility(student, diagnostic)
        if eligibility.eligible or include_ineligible:
            pool.append({"student": student, "diagnostic": diagnostic, "eligibility": eligibility.as_dict()})
    return pool


@router.get("/positions/{position_id}/suggestions")
def get_position_suggestions(position_id: str, limit: int = 20):
    """Eligible pool candidates ranked by the deterministic match score."""
    position = _one("training_positions", position_id, "position")
    students = _consenting_candidates()
    diagnostics = _latest_diagnostics_by_student([s["id"] for s in students])

    with supabase_guard("loading existing introductions for position"):
        existing = {
            r.get("student_id")
            for r in (
                get_supabase().table("introductions").select("student_id")
                .eq("position_id", position_id).execute()
            ).data or []
        }

    ranked = []
    for student in students:
        if student["id"] in existing:
            continue
        diagnostic = diagnostics.get(student["id"])
        if not evaluate_pool_eligibility(student, diagnostic).eligible:
            continue
        match = score_match(student, diagnostic, position)
        if match.blocked:
            continue
        ranked.append({"student": student, "diagnostic": diagnostic, "match": match.as_dict()})
    ranked.sort(key=lambda item: item["match"]["score"], reverse=True)
    return ranked[: max(1, min(limit, 100))]


# --------------------------------------------------------------------------- introductions
@router.post("/introductions", status_code=201)
def create_introduction(body: IntroductionCreate):
    position = _one("training_positions", body.position_id, "position")
    if position.get("status") != "open":
        raise HTTPException(status_code=409, detail="Position is not open")
    student = _one("students", body.student_id, "candidate", POOL_STUDENT_FIELDS)
    diagnostic = _latest_diagnostics_by_student([student["id"]]).get(student["id"])

    eligibility = evaluate_pool_eligibility(student, diagnostic)
    if not eligibility.eligible:
        raise HTTPException(
            status_code=409,
            detail={"message": "Candidate is not eligible for the employer pool", **eligibility.as_dict()},
        )
    match = score_match(student, diagnostic, position)
    if match.blocked:
        raise HTTPException(
            status_code=409,
            detail={"message": "Candidate does not meet this position's hard requirements", **match.as_dict()},
        )

    row = {
        "position_id": position["id"],
        "employer_id": position["employer_id"],
        "student_id": student["id"],
        "diagnostic_id": (diagnostic or {}).get("id"),
        "status": "proposed",
        "match_score": match.score,
        "match_reasons": match.reasons,
        "consultant_note": body.consultant_note,
    }
    with supabase_guard("creating introduction"):
        result = get_supabase().table("introductions").insert(row).execute()
    created = (result.data or [row])[0]
    _audit(
        "introduction_proposed",
        {"match_score": match.score},
        employer_id=position["employer_id"],
        introduction_id=created.get("id"),
    )
    return created


@router.get("/introductions")
def list_introductions(employer_id: str | None = None, status: str | None = None):
    query = get_supabase().table("introductions").select("*")
    if employer_id:
        query = query.eq("employer_id", employer_id)
    if status:
        query = query.eq("status", status)
    with supabase_guard("listing introductions"):
        return (query.order("updated_at", desc=True).execute()).data or []


@router.post("/introductions/{introduction_id}/transition")
def transition_introduction(introduction_id: str, body: IntroductionTransition):
    supabase = get_supabase()
    introduction = load_introduction(supabase, introduction_id)
    if body.to == "shared":
        # Re-check consent at the moment of sharing: it may have been withdrawn.
        student = _one("students", introduction["student_id"], "candidate", POOL_STUDENT_FIELDS)
        if not student.get("employer_sharing_consent"):
            raise HTTPException(status_code=409, detail="Candidate has withdrawn employer-sharing consent")
    return apply_transition(
        supabase,
        introduction,
        body.to,
        actor="admin",
        note=body.note,
        closed_reason=body.closed_reason,
    )


# --------------------------------------------------------------------------- fees
@router.get("/fees")
def get_fee_ledger(employer_id: str | None = None):
    query = get_supabase().table("fee_events").select("*")
    if employer_id:
        query = query.eq("employer_id", employer_id)
    with supabase_guard("loading fee ledger"):
        events = (query.order("created_at", desc=True).execute()).data or []
    return {"events": events, "totals_eur_cents": summarize_fees(events)}


@router.patch("/fees/{fee_event_id}")
def update_fee_event(fee_event_id: str, body: FeeEventUpdate):
    event = _one("fee_events", fee_event_id, "fee event")
    update: dict = {"status": body.status}
    if body.status == "invoiced":
        update["invoiced_at"] = _now()
    if body.status == "paid":
        update["paid_at"] = _now()
    with supabase_guard("updating fee event"):
        get_supabase().table("fee_events").update(update).eq("id", fee_event_id).execute()
    _audit(
        "fee_event_updated",
        {"status": body.status, "amount_eur_cents": event.get("amount_eur_cents")},
        employer_id=event.get("employer_id"),
        introduction_id=event.get("introduction_id"),
    )
    return {**event, **update}


# --------------------------------------------------------------------------- funnel
@router.get("/pipeline/summary")
def get_pipeline_summary():
    """Counts per stage: the investor-facing funnel."""
    supabase = get_supabase()
    with supabase_guard("loading pipeline summary"):
        intros = (supabase.table("introductions").select("*").execute()).data or []
        employers = (supabase.table("employers").select("status").execute()).data or []
        fees = (supabase.table("fee_events").select("status, amount_eur_cents").execute()).data or []
    by_status: dict[str, int] = {}
    for row in intros:
        by_status[row.get("status")] = by_status.get(row.get("status"), 0) + 1
    employers_by_status: dict[str, int] = {}
    for row in employers:
        employers_by_status[row.get("status")] = employers_by_status.get(row.get("status"), 0) + 1
    pool = get_candidate_pool(include_ineligible=True)
    return {
        "candidates_consented": len(pool),
        "candidates_eligible": sum(1 for p in pool if p["eligibility"]["eligible"]),
        "introductions_by_status": by_status,
        "introductions_reached": reached_counts(intros),
        "employers_by_status": employers_by_status,
        "fees_eur_cents": summarize_fees(fees),
    }


# --------------------------------------------------------------------------- profile updates
class ProfileUpdateDecision(BaseModel):
    decision: Literal["approve", "reject"]
    note: str | None = Field(default=None, max_length=500)


@router.get("/profile-updates")
def list_profile_updates(status: str = "pending"):
    """Candidate-reported changes waiting for a consultant (German level for now)."""
    supabase = get_supabase()
    with supabase_guard("loading profile update requests"):
        rows = supabase.table("profile_update_requests").select("*").eq("status", status).execute().data or []
        ids = list({r["student_id"] for r in rows})
        students = (
            supabase.table("students").select("id, name, country, german_level, german_certified")
            .in_("id", ids).execute().data or []
        ) if ids else []
    by_id = {s["id"]: s for s in students}
    rows.sort(key=lambda r: str(r.get("created_at") or ""))
    return [{**r, "student": by_id.get(r["student_id"])} for r in rows]


@router.post("/profile-updates/{request_id}/decision")
def decide_profile_update(request_id: str, body: ProfileUpdateDecision):
    """Approve: the student's profile changes, so checklist and pool rules follow.
    Reject: the profile stays as it is."""
    row = _one("profile_update_requests", request_id, "profile update request")
    if row.get("status") != "pending":
        raise HTTPException(status_code=409, detail=f"Request is already {row.get('status')}")
    supabase = get_supabase()
    with supabase_guard("deciding profile update request"):
        if body.decision == "approve":
            changes: dict = {"german_level": row["requested_value"]}
            if row.get("certified") is not None:
                changes["german_certified"] = row["certified"]
            supabase.table("students").update(changes).eq("id", row["student_id"]).execute()
        status = "approved" if body.decision == "approve" else "rejected"
        supabase.table("profile_update_requests").update({
            "status": status, "reviewed_at": _now(), "reviewer_note": body.note,
        }).eq("id", request_id).execute()
    _audit("profile_update_" + status, {
        "request_id": request_id, "student_id": row["student_id"], "field": row["field"],
        "requested_value": row["requested_value"], "certified": row.get("certified"),
    })
    return {"id": request_id, "status": status}
