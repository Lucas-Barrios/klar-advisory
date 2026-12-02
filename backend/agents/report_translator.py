"""Translate an approved readiness report into the candidate's language.

The report is written and reviewed in English. A translation is made only after
a consultant has approved it, and only the human-readable strings change: the
structure, numbers, URLs and program names are checked to be identical to the
English source before a translation is accepted. Anything that fails the check
falls back to English rather than showing an unchecked shape.
"""

from __future__ import annotations

import hashlib
import json
import os
import time
from typing import Any

from anthropic import Anthropic
from langsmith import Client
from langsmith.wrappers import wrap_anthropic

from services.ai_observability import AI_MODEL, AI_PROVIDER, build_usage_event, extract_usage_tokens
from services.trace_redaction import redact_trace_inputs

REQUEST_TYPE_REPORT_TRANSLATION = "report_translation"
TRANSLATABLE_LANGUAGES = {"es": "Spanish", "de": "German", "fr": "French", "pt": "Portuguese (Brazil)"}
REPORT_FIELDS = ("summary", "next_step_message", "roadmap", "recommendations")
# Keys whose values must stay exactly as in the English source.
FROZEN_KEYS = {"month", "url", "name", "type"}

_trace_client = Client(hide_inputs=redact_trace_inputs, hide_outputs=redact_trace_inputs)
client = wrap_anthropic(Anthropic(max_retries=2), tracing_extra={"client": _trace_client})

TRANSLATE_PROMPT = """You translate Klar readiness reports for international Ausbildung candidates.

You receive a JSON object. Return the same JSON object with every human-readable
string value translated into the target language. Rules:
- Keep every key, array length, number and null exactly as given.
- Do not translate or change the values of "month", "url", "name" or "type".
- Keep German terms that the candidate will meet in Germany in German, with the
  translation in brackets the first time: Ausbildung, Ausbildungsvertrag,
  Berufsschule, Anerkennung, Visum, Bundesagentur fuer Arbeit, Goethe-Zertifikat.
- Keep the tone: plain, direct, honest, addressed to the candidate as "you"
  in the informal form the language uses for young adults (tu / du / voce).
- Do not add, remove, soften or strengthen any statement. This text was approved
  by a human reviewer; you only change the language.
Return only the JSON object, no commentary."""


class TranslationError(RuntimeError):
    pass


def source_hash(record: dict[str, Any]) -> str:
    payload = {k: record.get(k) for k in REPORT_FIELDS}
    return hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def _same_shape(src: Any, out: Any, key: str | None = None) -> bool:
    """True when `out` has the structure of `src` and frozen values are untouched."""
    if key in FROZEN_KEYS:
        return src == out
    if isinstance(src, dict):
        return isinstance(out, dict) and set(src) == set(out) and all(
            _same_shape(src[k], out[k], k) for k in src
        )
    if isinstance(src, list):
        return isinstance(out, list) and len(src) == len(out) and all(
            _same_shape(a, b, key) for a, b in zip(src, out)
        )
    if isinstance(src, str):
        return isinstance(out, str) and (bool(out.strip()) or not src.strip())
    return src == out  # numbers, booleans, null


def _parse_json(text: str) -> Any:
    raw = text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw)


def translate_report(
    record: dict[str, Any],
    lang: str,
    *,
    diagnostic_id: str | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Return (translated fields, usage event). Raises TranslationError."""
    if lang not in TRANSLATABLE_LANGUAGES:
        raise TranslationError(f"unsupported language: {lang}")
    source = {k: record.get(k) for k in REPORT_FIELDS}

    start = time.perf_counter()
    response = client.messages.create(
        model=AI_MODEL,
        max_tokens=6000,
        system=TRANSLATE_PROMPT,
        messages=[{
            "role": "user",
            "content": f"Target language: {TRANSLATABLE_LANGUAGES[lang]}\n\n"
                       + json.dumps(source, ensure_ascii=False),
        }],
        timeout=float(os.getenv("TRANSLATION_TIMEOUT_SECONDS", "60")),
    )
    tokens_in, tokens_out = extract_usage_tokens(response)
    usage = build_usage_event(
        provider=AI_PROVIDER,
        model=AI_MODEL,
        request_type=REQUEST_TYPE_REPORT_TRANSLATION,
        diagnostic_id=diagnostic_id,
        student_id=None,
        input_tokens=tokens_in,
        output_tokens=tokens_out,
        latency_ms=int((time.perf_counter() - start) * 1000),
        success=True,
    )
    try:
        out = _parse_json(response.content[0].text)
    except (ValueError, IndexError, AttributeError) as exc:
        raise TranslationError("translation was not valid JSON") from exc
    if not _same_shape(source, out):
        raise TranslationError("translation changed the report structure")
    return out, usage
