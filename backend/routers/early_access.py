from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from database import get_supabase
from services.db_safety import supabase_guard

router = APIRouter()


class EarlyAccessRequest(BaseModel):
    name: str
    email: str
    pathway: str
    blocker: str | None = None


@router.post("/early-access")
def submit_early_access(body: EarlyAccessRequest):
    if not body.name.strip():
        raise HTTPException(status_code=422, detail="name is required")
    if "@" not in body.email or "." not in body.email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="valid email is required")
    if not body.pathway.strip():
        raise HTTPException(status_code=422, detail="pathway is required")

    supabase = get_supabase()
    with supabase_guard("inserting early access request"):
        supabase.table("early_access_requests").insert({
            "name": body.name.strip(),
            "email": str(body.email),
            "pathway": body.pathway.strip(),
            "blocker": body.blocker or None,
        }).execute()

    return {"success": True}
