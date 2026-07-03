import json


def parse_ai_json_response(
    raw_text: str,
    model_cls,
    ai_error_cls,
    *,
    json_error_msg: str,
    schema_error_msg: str,
) -> dict:
    from pydantic import ValidationError

    raw = raw_text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ai_error_cls(
            json_error_msg,
            error_type="JSONDecodeError",
        ) from exc

    try:
        validated = model_cls.model_validate(parsed)
    except ValidationError as exc:
        raise ai_error_cls(
            schema_error_msg,
            error_type="SchemaValidationError",
        ) from exc

    return validated.model_dump()
