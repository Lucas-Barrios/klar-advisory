"""Candidate access to their own results without an account.

Two kinds of bearer token authorise a candidate's changes (ticks, introductions
consent, profile update requests):

- the progress token created at submission, kept on that device
  (hash in diagnostics.progress_token_hash), and
- access tokens sent by email (hash in candidate_access_tokens), so the
  candidate can manage the page on any device. They expire.

Only hashes are stored. Links put the token in the URL fragment (#access=...),
which browsers never send to servers.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from services.progress_auth import generate_progress_token, hash_progress_token, verify_progress_token

logger = logging.getLogger(__name__)

ACCESS_TOKEN_TTL_DAYS = 30


def issue_access_token(supabase, diagnostic_id: str, purpose: str, *, now: datetime | None = None) -> str:
    """Create a token, store its hash, return the plain token (only ever sent by email)."""
    token = generate_progress_token()
    now = now or datetime.now(timezone.utc)
    supabase.table("candidate_access_tokens").insert({
        "diagnostic_id": diagnostic_id,
        "token_hash": hash_progress_token(token),
        "purpose": purpose,
        "expires_at": (now + timedelta(days=ACCESS_TOKEN_TTL_DAYS)).isoformat(),
    }).execute()
    return token


def _parse(ts) -> datetime | None:
    if isinstance(ts, datetime):
        return ts if ts.tzinfo else ts.replace(tzinfo=timezone.utc)
    try:
        parsed = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def candidate_token_valid(supabase, diagnostic: dict | None, token: str | None,
                          *, now: datetime | None = None) -> bool:
    if not diagnostic or not token:
        return False
    if verify_progress_token(token, diagnostic.get("progress_token_hash")):
        return True
    diagnostic_id = diagnostic.get("id")
    if not diagnostic_id:
        return False
    try:
        rows = supabase.table("candidate_access_tokens").select("id, expires_at").eq(
            "diagnostic_id", diagnostic_id
        ).eq("token_hash", hash_progress_token(token.strip())).execute().data or []
    except Exception:
        logger.warning("candidate_access_tokens unavailable; only the device token is accepted")
        return False
    now = now or datetime.now(timezone.utc)
    for row in rows:
        expires = _parse(row.get("expires_at"))
        if expires and expires > now:
            try:
                supabase.table("candidate_access_tokens").update(
                    {"last_used_at": now.isoformat()}
                ).eq("id", row["id"]).execute()
            except Exception:
                pass  # bookkeeping only
            return True
    return False
