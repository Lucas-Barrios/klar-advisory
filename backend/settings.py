"""Runtime configuration in one place.

Every environment variable the API reads for URLs, email and integrations is
listed here with its default. Values are read at call time (not import time)
so tests and scripts can change the environment without reloading modules.

Model, prompt-version and alert-threshold knobs stay next to the code that uses
them; docs/ARCHITECTURE.md lists every variable, including those.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

SITE_URL = "https://www.klaradvisory.de"
CONTACT_EMAIL = "hello@klaradvisory.de"


def _env(name: str, default: str | None = None) -> str | None:
    value = os.getenv(name)
    return value if value not in (None, "") else default


@dataclass(frozen=True)
class Settings:
    # Public site, used for links in emails and the admin review link.
    frontend_url: str
    admin_url: str
    email_asset_base_url: str

    # Email (Resend). Without an API key nothing is sent and a warning is logged.
    resend_api_key: str | None
    email_from: str
    email_reply_to: str
    consultant_email: str  # "a report is waiting for review"
    alert_email_to: str | None  # operational alerts (errors, cost)

    # Optional extra notification for new reports; failure never blocks the email.
    n8n_webhook_url: str | None

    # Database
    supabase_url: str | None
    supabase_service_key: str | None

    # Timeouts for model calls, in seconds
    document_timeout_seconds: float
    translation_timeout_seconds: float


def get_settings() -> Settings:
    return Settings(
        frontend_url=_env("FRONTEND_URL", SITE_URL).rstrip("/"),
        admin_url=_env("ADMIN_URL", SITE_URL).rstrip("/"),
        email_asset_base_url=_env("EMAIL_ASSET_BASE_URL", SITE_URL).rstrip("/"),
        resend_api_key=_env("RESEND_API_KEY"),
        email_from=_env("RESEND_FROM_EMAIL", CONTACT_EMAIL),
        email_reply_to=_env("RESEND_REPLY_TO", CONTACT_EMAIL),
        consultant_email=_env("CONSULTANT_EMAIL", CONTACT_EMAIL),
        alert_email_to=_env("ALERT_EMAIL_TO"),
        n8n_webhook_url=_env("N8N_WEBHOOK_URL"),
        supabase_url=_env("SUPABASE_URL"),
        supabase_service_key=_env("SUPABASE_SERVICE_KEY"),
        document_timeout_seconds=float(_env("DOCUMENT_TIMEOUT_SECONDS", "60")),
        translation_timeout_seconds=float(_env("TRANSLATION_TIMEOUT_SECONDS", "60")),
    )
