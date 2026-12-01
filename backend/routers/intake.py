"""Candidate intake helpers for the v2 form: the occupation list and the instant
eligibility precheck. Neither stores anything or takes personal contact data."""

from fastapi import APIRouter, Request

from database import get_supabase
from models.schemas import IntakePrecheckInput
from services.eligibility import evaluate_intake_precheck
from services.rate_limiter import limiter
from services.trades import active_trades, find_trade

router = APIRouter()


def _trades() -> list[dict]:
    try:
        supabase = get_supabase()
    except Exception:  # missing env in a fresh environment: still serve defaults
        supabase = None
    return active_trades(supabase)


@router.get("/trades")
def list_trades():
    return {"trades": _trades()}


@router.post("/precheck")
@limiter.limit("60/hour")
def precheck(request: Request, body: IntakePrecheckInput):
    trade = find_trade(body.target_occupation, _trades())
    result = evaluate_intake_precheck(
        age=body.age,
        has_school_leaving_certificate=body.has_school_leaving_certificate,
        german_level=body.german_level,
        german_certified=body.german_certified,
        trade_min_german_level=(trade or {}).get("min_german_level"),
    )
    return result.as_dict()
