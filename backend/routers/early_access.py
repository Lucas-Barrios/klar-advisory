from fastapi import APIRouter, HTTPException
from typing import Literal

from pydantic import BaseModel, Field

from database import get_supabase
from services.db_safety import supabase_guard

router = APIRouter()


class EarlyAccessRequest(BaseModel):
    # name is optional for the intake-exit waitlist (email only); the
    # employer/early-access form still sends it.
    name: str = ""
    email: str
    pathway: str
    blocker: str | None = None
    country: str | None = Field(default=None, max_length=80)
    source: Literal["early_access", "intake_exit"] | None = None


@router.post("/early-access")
def submit_early_access(body: EarlyAccessRequest):
    if not body.name.strip() and body.source != "intake_exit":
        raise HTTPException(status_code=422, detail="name is required")
    if "@" not in body.email or "." not in body.email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="valid email is required")
    if not body.pathway.strip():
        raise HTTPException(status_code=422, detail="pathway is required")

    row = {
        "name": body.name.strip(),
        "email": str(body.email),
        "pathway": body.pathway.strip(),
        "blocker": body.blocker or None,
    }
    # Columns added in migration 20261202120000; only sent when set so the
    # original form keeps working before the migration is applied.
    if body.country:
        row["country"] = body.country.strip()
    if body.source:
        row["source"] = body.source

    supabase = get_supabase()
    with supabase_guard("inserting early access request"):
        supabase.table("early_access_requests").insert(row).execute()

    return {"success": True}
