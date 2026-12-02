import difflib
import hashlib
import logging
import re
from datetime import datetime, timezone

import httpx
from anthropic import Anthropic
from dotenv import load_dotenv
from pydantic import BaseModel

from database import get_supabase
from services.ai_observability import AI_MODEL
from services.ai_parse import parse_ai_json_response
from services.db_safety import supabase_guard

load_dotenv()

logger = logging.getLogger(__name__)

_client: Anthropic | None = None

_CLASSIFY_SYSTEM_PROMPT = """\
You classify changes detected in regulatory web pages for immigration pathways.

Respond ONLY with valid JSON — no prose, no markdown fences:
{"is_material": <bool>, "summary": "<one sentence, max 25 words>"}

A change is MATERIAL if it affects, for the given pathway:
- Visa or permit eligibility criteria
- Application deadlines or processing timescales
- Required documents or supporting evidence

Formatting rewrites, spelling corrections, and cosmetic wording changes that
do not alter any of the above are NOT material."""


class _ChangeClassification(BaseModel):
    is_material: bool
    summary: str


class RegulatoryMonitorError(RuntimeError):
    def __init__(self, message: str, *, error_type: str | None = None):
        super().__init__(message)
        self.error_type = error_type


def _get_anthropic_client() -> Anthropic:
    global _client
    if _client is None:
        _client = Anthropic(max_retries=2)
    return _client


def _strip_html(html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html)
    return " ".join(text.split())


def _fetch_clean(url: str) -> str:
    response = httpx.get(url, timeout=10.0)
    response.raise_for_status()
    return _strip_html(response.text)


def fetch_and_hash(source: dict) -> str:
    """Fetch source URL, strip HTML to plain text, return SHA-256 of the result."""
    text = _fetch_clean(source["url"])
    return hashlib.sha256(text.encode()).hexdigest()


def check_source(source: dict) -> dict | None:
    """Fetch source, compare hash to stored value.

    - Unchanged: update last_checked_at only, return None.
    - First-time (no stored hash): store baseline hash, return None.
    - Changed: compute unified diff, update tracked_sources, return {"diff_text": ...}.
    """
    new_text = _fetch_clean(source["url"])
    new_hash = hashlib.sha256(new_text.encode()).hexdigest()

    now = datetime.now(timezone.utc).isoformat()
    supabase = get_supabase()
    old_hash = source.get("last_content_hash")

    if new_hash == old_hash:
        with supabase_guard(f"update last_checked_at for {source.get('name')}"):
            supabase.table("tracked_sources").update({"last_checked_at": now}).eq("id", source["id"]).execute()
        return None

    # First-time baseline — nothing to diff against yet.
    if old_hash is None:
        with supabase_guard(f"set initial hash for {source.get('name')}"):
            supabase.table("tracked_sources").update({"last_content_hash": new_hash, "last_checked_at": now}).eq(
                "id", source["id"]
            ).execute()
        return None

    new_lines = new_text.splitlines(keepends=True)
    diff_lines = list(
        difflib.unified_diff(
            [],
            new_lines,
            fromfile="previous",
            tofile="current",
            lineterm="\n",
        )
    )
    diff_text = "".join(diff_lines) if diff_lines else new_text

    with supabase_guard(f"update hash for {source.get('name')}"):
        supabase.table("tracked_sources").update({"last_content_hash": new_hash, "last_checked_at": now}).eq("id", source["id"]).execute()

    return {"diff_text": diff_text}


def classify_change(diff_text: str, pathway_tag: str) -> dict:
    """One Claude call — returns {"is_material": bool, "summary": str}."""
    client = _get_anthropic_client()
    response = client.messages.create(
        model=AI_MODEL,
        max_tokens=256,
        system=_CLASSIFY_SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": f"Pathway: {pathway_tag}\n\nChange detected:\n{diff_text[:8000]}",
            }
        ],
        timeout=30.0,
    )
    raw_text = response.content[0].text
    return parse_ai_json_response(
        raw_text,
        _ChangeClassification,
        RegulatoryMonitorError,
        json_error_msg="Regulatory classification response was not valid JSON.",
        schema_error_msg="Regulatory classification response failed schema validation.",
    )


def process_all_sources() -> list[dict]:
    """Fetch every active tracked_source, classify any change, store in regulatory_changes."""
    supabase = get_supabase()
    result = supabase.table("tracked_sources").select("*").eq("active", True).execute()
    sources = result.data or []

    processed = []
    for source in sources:
        name = source.get("name") or source.get("id", "unknown")
        try:
            change = check_source(source)
            is_changed = change is not None
            is_material = None

            if change:
                classification = classify_change(change["diff_text"], source["pathway_tag"])
                is_material = classification["is_material"]

                now = datetime.now(timezone.utc).isoformat()
                row = {
                    "source_id": source["id"],
                    "detected_at": now,
                    "diff_text": change["diff_text"],
                    "is_material": is_material,
                    "summary": classification["summary"],
                    "pathway_tag": source["pathway_tag"],
                    "review_status": "pending",
                }
                with supabase_guard(f"insert regulatory_changes for {name}"):
                    supabase.table("regulatory_changes").insert(row).execute()

            logger.info("source=%r changed=%s material=%s", name, is_changed, is_material)
            processed.append({"source": name, "changed": is_changed, "is_material": is_material})

        except Exception as exc:
            logger.error("process_all_sources: skipping source %r: %s", name, exc)
            processed.append({"source": name, "changed": False, "is_material": None, "error": str(exc)})

    return processed
