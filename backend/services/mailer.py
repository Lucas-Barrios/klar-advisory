"""The one place that sends email (through Resend).

Every caller builds its message with services.email_templates and hands it to
send_email(). Sending never raises: a missing API key, an HTTP error or a
network failure is logged and reported as False, so a failed email can never
break the request or background job that triggered it.
"""

from __future__ import annotations

import asyncio
import logging

import httpx

from settings import get_settings

logger = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"
TIMEOUT_SECONDS = 10.0


def send_email(
    *,
    to: str,
    subject: str,
    html: str,
    text: str | None = None,
    sender_name: str = "Klar",
    reply_to: bool = True,
    purpose: str = "email",
) -> bool:
    """Send one email. Returns True when Resend accepted it.

    `purpose` only labels log lines ("approval email", "alert", ...); it never
    contains personal data.
    """
    settings = get_settings()
    if not settings.resend_api_key:
        logger.warning("RESEND_API_KEY not set; %s not sent", purpose)
        return False

    payload: dict = {
        "from": f"{sender_name} <{settings.email_from}>",
        "to": [to],
        "subject": subject,
        "html": html,
    }
    if text:
        payload["text"] = text
    if reply_to:
        payload["reply_to"] = settings.email_reply_to

    try:
        response = httpx.post(
            RESEND_URL,
            headers={"Authorization": f"Bearer {settings.resend_api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=TIMEOUT_SECONDS,
        )
    except Exception as exc:
        logger.warning("%s failed: %s", purpose.capitalize(), type(exc).__name__)
        return False

    if response.status_code >= 400:
        logger.warning("%s rejected: status=%s body=%s", purpose.capitalize(), response.status_code, response.text[:200])
        return False
    return True


async def send_email_async(**kwargs) -> bool:
    """send_email() for async callers; runs the request off the event loop."""
    return await asyncio.to_thread(send_email, **kwargs)
