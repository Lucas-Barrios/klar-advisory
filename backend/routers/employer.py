"""Employer portal API. Authenticated with an invite token (services.employer_auth).

Employers see only introductions a consultant has shared with them, as
pseudonymised candidate cards. They can record interest, interviews and a
signed training contract; later milestones are confirmed by a consultant.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from database import get_supabase
from models.schemas import EmployerDecisionInput, PositionCreate, PositionUpdate
from services.db_safety import supabase_guard
from services.employer_auth import require_employer
from services.introductions import apply_transition, employer_candidate_card, load_introduction
from services.pipeline import EMPLOYER_VISIBLE

router = APIRouter()

EMPLOYER_PUBLIC_FIELDS = ("id", "legal_name", "contact_name", "city", "sector", "status", "fee_schedule")
CARD_STUDENT_FIELDS = (
    "id, name, country, age, german_level, german_course_enrolled, english_level, "
    "education_level, field_of_study, work_experience_years, trade_interests, timeline, "
    "employer_sharing_consent"
)
CARD_DIAGNOSTIC_FIELDS = (
    "id, overall_score, language_score, education_score, pathway_fit_score, "
    "timeline_score, documentation_score, reviewed_at"
)


@router.get("/me")
def get_me(employer: dict = Depends(require_employer)):
    return {k: employer.get(k) for k in EMPLOYER_PUBLIC_FIELDS}


@router.get("/positions")
def list_my_positions(employer: dict = Depends(require_employer)):
    with supabase_guard("listing employer positions"):
        rows = (
            get_supabase().table("training_positions").select("*")
            .eq("employer_id", employer["id"]).order("created_at", desc=True).execute()
        )
    return rows.data or []


@router.post("/positions", status_code=201)
def create_my_position(body: PositionCreate, employer: dict = Depends(require_employer)):
    payload = {**body.model_dump(mode="json"), "employer_id": employer["id"]}
    with supabase_guard("creating employer position"):
        result = get_supabase().table("training_positions").insert(payload).execute()
    return (result.data or [payload])[0]


@router.patch("/positions/{position_id}")
def update_my_position(position_id: str, body: PositionUpdate, employer: dict = Depends(require_employer)):
    supabase = get_supabase()
    with supabase_guard("loading employer position"):
        rows = (
            supabase.table("training_positions").select("id, employer_id")
            .eq("id", position_id).execute()
        ).data or []
    if not rows or rows[0].get("employer_id") != employer["id"]:
        raise HTTPException(status_code=404, detail="Position not found")
    payload = body.model_dump(mode="json", exclude_none=True)
    if not payload:
        raise HTTPException(status_code=422, detail="Nothing to update")
    payload["updated_at"] = datetime.now(timezone.utc).isoformat()
    with supabase_guard("updating employer position"):
        result = supabase.table("training_positions").update(payload).eq("id", position_id).execute()
    return (result.data or [payload])[0]


@router.get("/candidates")
def list_shared_candidates(employer: dict = Depends(require_employer)):
    supabase = get_supabase()
    with supabase_guard("listing shared introductions"):
        intros = (
            supabase.table("introductions").select("*")
            .eq("employer_id", employer["id"]).order("updated_at", desc=True).execute()
        ).data or []
    intros = [i for i in intros if i.get("status") in EMPLOYER_VISIBLE]
    if not intros:
        return []

    student_ids = list({i["student_id"] for i in intros})
    diagnostic_ids = [i["diagnostic_id"] for i in intros if i.get("diagnostic_id")]
    with supabase_guard("loading shared candidate profiles"):
        students = {
            s["id"]: s
            for s in (
                supabase.table("students").select(CARD_STUDENT_FIELDS).in_("id", student_ids).execute()
            ).data or []
        }
        diagnostics = {}
        if diagnostic_ids:
            diagnostics = {
                d["id"]: d
                for d in (
                    supabase.table("diagnostics").select(CARD_DIAGNOSTIC_FIELDS)
                    .in_("id", diagnostic_ids).execute()
                ).data or []
            }

    cards = []
    for intro in intros:
        student = students.get(intro["student_id"])
        # Consent withdrawn after sharing: hide the profile, keep the pipeline row.
        if not student or not student.get("employer_sharing_consent"):
            continue
        cards.append(employer_candidate_card(student, diagnostics.get(intro.get("diagnostic_id")), intro))
    return cards


@router.post("/candidates/{introduction_id}/decision")
def record_decision(
    introduction_id: str,
    body: EmployerDecisionInput,
    employer: dict = Depends(require_employer),
):
    supabase = get_supabase()
    introduction = load_introduction(supabase, introduction_id)
    if introduction.get("employer_id") != employer["id"] or introduction.get("status") not in EMPLOYER_VISIBLE:
        raise HTTPException(status_code=404, detail="Introduction not found")
    updated = apply_transition(
        supabase,
        introduction,
        body.decision,
        actor="employer",
        note=body.note,
        employer=employer,
    )
    fee = updated.get("fee_event")
    return {
        "introduction_id": introduction_id,
        "status": updated["status"],
        "fee_eur_cents": fee["amount_eur_cents"] if fee else None,
    }
