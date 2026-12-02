"""Cached translations of approved reports, one per language.

The English report is the reviewed source. A translation is stored under
diagnostics.report_translations[lang] together with the hash of the English
fields it was made from, so an edited report is translated again instead of
showing a stale version.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from agents.report_translator import (
    REPORT_FIELDS,
    TRANSLATABLE_LANGUAGES,
    TranslationError,
    source_hash,
    translate_report,
)
from services.ai_observability import persist_usage_event
from services.diagnostic_versions import TRANSLATION_PROMPT_VERSION_DEFAULT

logger = logging.getLogger(__name__)
SUPPORTED_LANGUAGES = ("en", *TRANSLATABLE_LANGUAGES)


def get_or_create_translation(supabase: Any, record: dict[str, Any], lang: str) -> dict[str, Any]:
    """Report fields in `lang`, plus whether they are a machine translation.

    Never raises for translation problems: falls back to the English source.
    """
    english = {k: record.get(k) for k in REPORT_FIELDS}
    if lang == "en" or lang not in TRANSLATABLE_LANGUAGES:
        return {"lang": "en", "translated": False, **english}

    digest = source_hash(record)
    cache = record.get("report_translations") or {}
    hit = cache.get(lang)
    if isinstance(hit, dict) and hit.get("source_hash") == digest and isinstance(hit.get("fields"), dict):
        return {"lang": lang, "translated": True, **hit["fields"]}

    try:
        fields, usage = translate_report(record, lang, diagnostic_id=record.get("id"))
    except TranslationError as exc:
        logger.warning("Report translation to %s failed: %s", lang, exc)
        return {"lang": "en", "translated": False, **english}
    except Exception as exc:  # provider errors: show English, never a 500
        logger.warning("Report translation to %s errored: %s", lang, type(exc).__name__)
        return {"lang": "en", "translated": False, **english}

    try:
        persist_usage_event(supabase, usage)
    except Exception:
        pass
    cache = {
        **cache,
        lang: {
            "source_hash": digest,
            "fields": fields,
            "prompt_version": TRANSLATION_PROMPT_VERSION_DEFAULT,
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
    }
    try:
        supabase.table("diagnostics").update({"report_translations": cache}).eq("id", record.get("id")).execute()
    except Exception as exc:
        logger.warning("Could not cache report translation: %s", type(exc).__name__)
    return {"lang": lang, "translated": True, **fields}
