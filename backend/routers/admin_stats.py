"""Admin: queue statistics and monthly AI cost (TCO)."""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from database import get_supabase
from routers._admin_common import guard_500
from services.admin_auth import require_admin_authorization
from services.ai_observability import aggregate_monthly_usage
from services.db_safety import supabase_guard

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(require_admin_authorization)])


@router.get("/stats")
def get_stats():
    supabase = get_supabase()

    with supabase_guard("fetching pending diagnostic count for stats"):
        pending = supabase.table("diagnostics").select("id", count="exact").eq("status", "pending").execute()

    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    with supabase_guard("fetching today's approved diagnostic count for stats"):
        approved_today = (
            supabase.table("diagnostics").select("id", count="exact").eq("status", "approved").gte("reviewed_at", today_start).execute()
        )

    with supabase_guard("fetching total diagnostic count for stats"):
        total = supabase.table("diagnostics").select("id", count="exact").execute()

    with supabase_guard("fetching total approved diagnostic count for stats"):
        approved_count_result = supabase.table("diagnostics").select("id", count="exact").eq("status", "approved").execute()
    approved_count = approved_count_result.count or 0

    with supabase_guard("fetching consultation-booked count for stats"):
        booked_count_result = supabase.table("diagnostics").select("id", count="exact").eq("consultation_booked", True).execute()
    booked_count = booked_count_result.count or 0

    conversion_rate = round((booked_count / approved_count) * 100, 1) if approved_count > 0 else 0

    return {
        "pending": pending.count or 0,
        "approved_today": approved_today.count or 0,
        "total": total.count or 0,
        "approved_count": approved_count,
        "booked_count": booked_count,
        "conversion_rate": conversion_rate,
    }


def month_window(now: datetime) -> tuple[str, str]:
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if now.month == 12:
        next_month = now.replace(year=now.year + 1, month=1, day=1)
    else:
        next_month = now.replace(month=now.month + 1, day=1)
    next_month = next_month.replace(hour=0, minute=0, second=0, microsecond=0)
    return month_start.isoformat(), next_month.isoformat()


def fetch_monthly_usage_events(supabase, month_start: str, next_month: str) -> list[dict]:
    try:
        result = supabase.table("ai_usage_events").select("*").gte("created_at", month_start).lt("created_at", next_month).execute()
        return result.data or []
    except Exception as primary_error:
        logger.warning(
            "ai_usage_events query failed; attempting audit_log telemetry fallback",
            extra={"error_type": primary_error.__class__.__name__},
        )
        try:
            audit_rows = (
                supabase.table("audit_log")
                .select("created_at, details")
                .eq("action", "ai_usage_event")
                .gte("created_at", month_start)
                .lt("created_at", next_month)
                .execute()
            )
        except Exception as fallback_error:
            logger.error(
                "audit_log telemetry fallback query failed",
                extra={
                    "primary_error_type": primary_error.__class__.__name__,
                    "fallback_error_type": fallback_error.__class__.__name__,
                },
            )
            raise
        events = []
        for row in audit_rows.data or []:
            telemetry = (row.get("details") or {}).get("telemetry")
            if telemetry:
                telemetry.setdefault("created_at", row.get("created_at"))
                events.append(telemetry)
        return events


@router.get("/tco")
def get_tco():
    supabase = get_supabase()
    now = datetime.now(timezone.utc)
    month_start, next_month = month_window(now)
    events = guard_500(
        lambda: fetch_monthly_usage_events(supabase, month_start, next_month),
        detail="Could not load TCO metrics",
    )
    return aggregate_monthly_usage(events, now=now)
