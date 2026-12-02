"""Candidate emails (approval, access link), sent through Resend.

Bilingual (EN/ES) because the candidate's interface language is not stored.
Links carry the access token in the URL fragment, never in the query string.
"""

from __future__ import annotations

import html
import logging
import os

import httpx

from services.redaction import mask_email_for_log

logger = logging.getLogger(__name__)

INK = "#1B2229"
SIGNAL = "#FFC20E"
GROUND = "#F2F4F1"


def frontend_url() -> str:
    return os.getenv("FRONTEND_URL", "https://klar-advisory.vercel.app").rstrip("/")


def results_link(diagnostic_id: str, token: str | None) -> str:
    base = f"{frontend_url()}/results/{diagnostic_id}"
    return f"{base}#access={token}" if token else base


def _layout(heading_en: str, body_en: str, heading_es: str, body_es: str, cta_href: str,
            cta_label: str, footnote: str) -> str:
    esc = html.escape
    button_style = (
        f"display:inline-block;background:{SIGNAL};color:{INK};font-weight:700;font-size:16px;"
        "padding:14px 26px;border-radius:4px;text-decoration:none;"
    )
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:{GROUND};font-family:Arial,Helvetica,sans-serif;color:{INK};">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px;">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:1px solid #D5DBD3;border-radius:12px;">
      <tr><td style="background:{INK};padding:18px 28px;border-radius:12px 12px 0 0;">
        <span style="font-size:22px;font-weight:800;color:#FFFFFF;">Klar</span>
        <span style="display:inline-block;width:8px;height:8px;background:{SIGNAL};margin-left:3px;"></span>
      </td></tr>
      <tr><td style="padding:28px;">
        <p style="margin:0 0 8px;font-size:22px;font-weight:700;">{esc(heading_en)}</p>
        <p style="margin:0 0 20px;font-size:16px;line-height:1.5;">{esc(body_en)}</p>
        <p style="margin:0 0 8px;font-size:18px;font-weight:700;" lang="es">{esc(heading_es)}</p>
        <p style="margin:0 0 24px;font-size:16px;line-height:1.5;" lang="es">{esc(body_es)}</p>
        <a href="{esc(cta_href, quote=True)}" style="{button_style}">{esc(cta_label)}</a>
        <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#46586B;">{esc(footnote)}</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>"""


def approval_email(first_name: str, link: str) -> tuple[str, str]:
    name = first_name or "there"
    subject = "Your Klar plan is ready · Tu plan de Klar está listo"
    body = _layout(
        f"Your plan is ready, {name}.",
        "A Klar consultant has reviewed your check. Open your results to see where you are on the route and what to prepare next.",
        f"Tu plan está listo, {first_name or ''}".strip() + ".",
        "Un consultor de Klar revisó tu evaluación. Abre tus resultados para ver en qué parada estás y qué preparar.",
        link,
        "Open my results · Ver mis resultados",
        "This link also lets you manage your results on this device for 30 days. Don't forward it. · "
        "Este enlace también te permite gestionar tus resultados en este dispositivo durante 30 días. No lo reenvíes.",
    )
    return subject, body


def access_link_email(link: str) -> tuple[str, str]:
    subject = "Your Klar link · Tu enlace de Klar"
    body = _layout(
        "Here is your link.",
        "Open it on the device where you want to manage your results. It works for 30 days.",
        "Aquí está tu enlace.",
        "Ábrelo en el dispositivo donde quieres gestionar tus resultados. Funciona durante 30 días.",
        link,
        "Open my results · Ver mis resultados",
        "If you didn't ask for this, you can ignore this email. · Si no lo pediste, puedes ignorar este correo.",
    )
    return subject, body


async def send_email(to: str, subject: str, html_body: str, *, kind: str) -> bool:
    resend_key = os.getenv("RESEND_API_KEY")
    if not resend_key:
        logger.warning("RESEND_API_KEY not set; skipping %s email", kind)
        return False
    from_addr = os.getenv("RESEND_FROM_EMAIL", "hello@mail.kairosconsulting.co")
    try:
        async with httpx.AsyncClient(timeout=10) as http:
            resp = await http.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {resend_key}", "Content-Type": "application/json"},
                json={
                    "from": f"Klar <{from_addr}>",
                    "reply_to": os.getenv("RESEND_REPLY_TO", "hello@klaradvisory.de"),
                    "to": [to],
                    "subject": subject,
                    "html": html_body,
                },
            )
        if resp.status_code >= 400:
            logger.warning("%s email failed: status=%s", kind, resp.status_code)
            return False
        logger.info("%s email sent to %s", kind, mask_email_for_log(to))
        return True
    except Exception as exc:
        logger.warning("%s email failed: %s", kind, type(exc).__name__)
        return False
