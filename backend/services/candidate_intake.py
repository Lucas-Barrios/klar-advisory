"""Normalising a candidate's intake answers before they are stored."""

from __future__ import annotations

from models.schemas import INTAKE_V2_FIELDS
from services.trades import active_trades, find_trade


def apply_intake_v2(student_data: dict, supabase) -> dict | None:
    """Normalise intake-v2 fields in place before the students insert.

    - Unset v2 fields are removed, so v1 submissions never reference columns
      that may not exist yet.
    - The chosen occupation must be an active trade; its cluster becomes the
      candidate's trade interest (deterministic, used by matching).

    Returns the matched trade (or None) so the caller can give the agent its
    German occupation name without storing it on the student row.
    """
    for key in INTAKE_V2_FIELDS:
        if student_data.get(key) is None:
            student_data.pop(key, None)

    slug = student_data.get("target_occupation")
    if not slug:
        return None
    trade = find_trade(slug, active_trades(supabase))
    if trade is None:
        student_data.pop("target_occupation", None)
        return None
    student_data["trade_interests"] = [trade["trade_cluster"]]
    return trade


def occupation_display_name(trade: dict | None) -> str | None:
    """Readable occupation for staff emails: "Cook (Koch/Köchin)"."""
    if not trade:
        return None
    english, german = trade.get("label_en"), trade.get("beruf")
    if english and german and english != german:
        return f"{english} ({german})"
    return english or german or trade.get("slug")
