"""Emails that follow a candidate through review.

- notify_review_pending: a new report is waiting; tells the consultant.
- notify_student_approved: the consultant approved; tells the candidate, in
  their language, after preparing the translated report.

Both run as FastAPI background tasks and never raise.
"""

from __future__ import annotations

import asyncio
import logging

import httpx

from database import get_supabase
from services.email_templates import approval_email, consultant_review_email
from services.mailer import send_email_async
from services.redaction import mask_email_for_log
from services.report_translations import SUPPORTED_LANGUAGES, get_or_create_translation
from services.request_id import set_request_id
from settings import get_settings

logger = logging.getLogger(__name__)

_TRANSLATION_FIELDS = "id, status, summary, next_step_message, roadmap, recommendations, report_translations"


async def _prewarm_translation(diagnostic_id: str, lang: str) -> None:
    """Translate the approved report now so the email link opens instantly."""

    def _run() -> None:
        supabase = get_supabase()
        result = supabase.table("diagnostics").select(_TRANSLATION_FIELDS).eq("id", diagnostic_id).single().execute()
        if result.data and result.data.get("status") == "approved":
            get_or_create_translation(supabase, result.data, lang)

    try:
        await asyncio.to_thread(_run)
    except Exception as exc:  # the email still goes out; the page translates on demand
        logger.warning("Translation prewarm failed: %s", type(exc).__name__)


async def notify_student_approved(
    diagnostic_id: str,
    name: str,
    email: str,
    request_id: str | None = None,
    language: str = "en",
) -> None:
    if request_id:
        set_request_id(request_id)
    if not email or "@" not in email:
        logger.warning("Skipping approval email for diagnostic %s — no valid email", diagnostic_id)
        return
    if not get_settings().resend_api_key:
        logger.warning("RESEND_API_KEY not set — skipping approval email")
        return

    lang = language if language in SUPPORTED_LANGUAGES else "en"
    if lang != "en":
        await _prewarm_translation(diagnostic_id, lang)

    message = approval_email(name=name, diagnostic_id=diagnostic_id, lang=lang)
    sent = await send_email_async(to=email, subject=message.subject, html=message.html, text=message.text, purpose="approval email")
    if sent:
        logger.info("Approval email sent to %s for diagnostic %s", mask_email_for_log(email), diagnostic_id)


async def notify_review_pending(
    diagnostic_id: str,
    name: str,
    email: str,
    pathway: str,
    request_id: str | None = None,
    details: dict | None = None,
) -> None:
    """Tell the consultant a new report is waiting for approval.

    Emails CONSULTANT_EMAIL. If N8N_WEBHOOK_URL is set, that webhook is called
    as well; it is optional and its failure never affects the email.
    """
    if request_id:
        set_request_id(request_id)
    settings = get_settings()
    details = {"pathway": pathway, **(details or {})}
    review_url = f"{settings.admin_url}/admin"

    first = name.split()[0] if (name or "").strip() else ""
    message = consultant_review_email(diagnostic_id=diagnostic_id, first_name=first, details=details, review_url=review_url)
    sent = await send_email_async(
        to=settings.consultant_email,
        subject=message.subject,
        html=message.html,
        text=message.text,
        reply_to=False,
        purpose="consultant review email",
    )
    if sent:
        logger.info("Consultant notified by email for diagnostic %s", diagnostic_id)

    if settings.n8n_webhook_url:
        await _call_n8n(settings.n8n_webhook_url, diagnostic_id, name, email, pathway, review_url)


async def _call_n8n(webhook: str, diagnostic_id: str, name: str, email: str, pathway: str, review_url: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                webhook,
                json={
                    "diagnostic_id": diagnostic_id,
                    "student_name": name,
                    "student_email": email,
                    "pathway": pathway,
                    "review_url": review_url,
                },
            )
        if response.status_code >= 400:
            logger.warning("n8n webhook returned %s for diagnostic %s", response.status_code, diagnostic_id)
    except Exception as exc:
        logger.warning("Optional n8n webhook failed for diagnostic %s: %s", diagnostic_id, type(exc).__name__)
