"""Employer invite-token authentication.

Pilot-stage design: a consultant issues an invite link per employer contact.
Only the SHA-256 hash is stored; the raw token is shown once. Tokens can be
revoked and can expire. Upgrade path: Supabase Auth magic links once there are
more than a handful of employer users.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import secrets
from datetime import datetime, timezone

from fastapi import Header, HTTPException, status

from database import get_supabase
from services.admin_auth import extract_bearer_token
from services.db_safety import supabase_guard

logger = logging.getLogger(__name__)

TOKEN_PREFIX = "klar_emp_"


def generate_employer_token() -> str:
    return TOKEN_PREFIX + secrets.token_urlsafe(32)


def hash_employer_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _parse_ts(value) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def token_is_active(row: dict, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    if row.get("revoked_at"):
        return False
    expires = _parse_ts(row.get("expires_at"))
    return not (expires and expires <= now)


def require_employer(authorization: str | None = Header(default=None)) -> dict:
    """FastAPI dependency returning the authenticated employer record."""
    token = extract_bearer_token(authorization)
    if not token or not token.startswith(TOKEN_PREFIX):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing employer authorization",
            headers={"WWW-Authenticate": "Bearer"},
        )

    supabase = get_supabase()
    token_hash = hash_employer_token(token)
    with supabase_guard("looking up employer access token"):
        rows = (
            supabase.table("employer_access_tokens")
            .select("id, employer_id, token_hash, expires_at, revoked_at")
            .eq("token_hash", token_hash)
            .execute()
        ).data or []

    row = next(
        (r for r in rows if hmac.compare_digest(r.get("token_hash", ""), token_hash)),
        None,
    )
    if row is None or not token_is_active(row):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid or expired employer link")

    with supabase_guard("loading employer for access token"):
        employers = (
            supabase.table("employers").select("*").eq("id", row["employer_id"]).execute()
        ).data or []
    if not employers or employers[0].get("status") == "paused":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employer access is not active")

    try:
        supabase.table("employer_access_tokens").update(
            {"last_used_at": datetime.now(timezone.utc).isoformat()}
        ).eq("id", row["id"]).execute()
    except Exception:
        logger.warning("Could not record employer token use (non-blocking)", exc_info=True)

    return employers[0]
