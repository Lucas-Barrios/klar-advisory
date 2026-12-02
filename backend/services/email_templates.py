"""Branded transactional email for Klar.

One layout for every candidate-facing email, in the board palette from
docs/brand: ink and board for the header, signal yellow for the one action,
ground for the page. Table layout and inline styles only, because that is what
Gmail, Outlook and Apple Mail all render the same way.

Every value that comes from a person (name, summary text) is HTML-escaped here,
so callers can pass raw strings.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from html import escape

# Brand tokens (docs/brand/README.md)
INK = "#0D2440"
BOARD = "#1B2229"
SIGNAL = "#FFC20E"
GROUND = "#F2F4F1"
FLAP_INK = "#F4F6F8"
MUTED = "#5B6772"
RULE = "#DDE2DD"

FONT_TEXT = "'Atkinson Hyperlegible', 'Helvetica Neue', Helvetica, Arial, sans-serif"
FONT_DISPLAY = "'Big Shoulders Display', 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif"

CONTACT_EMAIL = "hello@klaradvisory.de"


def _asset_base() -> str:
    return os.getenv("EMAIL_ASSET_BASE_URL", "https://www.klaradvisory.de").rstrip("/")


def _site_url() -> str:
    return os.getenv("FRONTEND_URL", "https://www.klaradvisory.de").rstrip("/")


@dataclass(frozen=True)
class Email:
    subject: str
    html: str
    text: str


def _layout(*, preheader: str, tag: str, body: str) -> str:
    """Wrap body rows in the Klar frame. `body` is trusted HTML built here."""
    logo = f"{_asset_base()}/email/klar-wordmark-reversed@3x.png"
    site = _site_url()
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>Klar</title>
</head>
<body style="margin:0;padding:0;background:{GROUND};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">{escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{GROUND};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0"
           style="width:100%;max-width:560px;background:#FFFFFF;border:1px solid {RULE};border-radius:4px;">
      <tr><td style="background:{BOARD};padding:20px 28px;border-radius:4px 4px 0 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td valign="middle"><img src="{logo}" width="88" height="46" alt="Klar"
               style="display:block;border:0;width:88px;height:auto;color:{FLAP_INK};font:700 24px {FONT_DISPLAY};"></td>
          <td valign="middle" align="right">
            <span style="display:inline-block;background:{SIGNAL};color:{INK};font:700 11px {FONT_TEXT};
                         letter-spacing:0.08em;text-transform:uppercase;padding:5px 9px;border-radius:2px;">{escape(tag)}</span>
          </td>
        </tr></table>
      </td></tr>
      {body}
      <tr><td style="padding:18px 28px 24px;border-top:1px solid {RULE};">
        <p style="margin:0;font:12px/1.6 {FONT_TEXT};color:{MUTED};">
          Klar &middot; from anywhere to a training contract in Germany<br>
          <a href="{site}" style="color:{MUTED};">klaradvisory.de</a> &middot;
          <a href="mailto:{CONTACT_EMAIL}" style="color:{MUTED};">{CONTACT_EMAIL}</a>
        </p>
        <p style="margin:8px 0 0;font:12px/1.6 {FONT_TEXT};color:{MUTED};">
          You get this email because you took the Klar check. Reply to it with any question;
          a person reads every reply.
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>"""


def approval_email(*, name: str | None, diagnostic_id: str) -> Email:
    first = (name or "").split()[0] if (name or "").strip() else ""
    greet = escape(first) if first else "there"
    url = f"{_site_url()}/results/{escape(diagnostic_id)}"

    items = "".join(
        f'<tr><td valign="top" style="padding:3px 10px 3px 0;font:15px/1.6 {FONT_TEXT};color:{MUTED};">&#9632;</td>'
        f'<td style="padding:3px 0;font:15px/1.6 {FONT_TEXT};color:{INK};">{line}</td></tr>'
        for line in (
            "Your readiness score and what it is based on",
            "A month-by-month plan to your Ausbildung start",
            "Matching training places from the Bundesagentur f&uuml;r Arbeit",
            "A German CV and cover letter you can edit",
        )
    )
    body = f"""
      <tr><td style="padding:32px 28px 8px;">
        <h1 style="margin:0 0 12px;font:700 30px/1.1 {FONT_DISPLAY};color:{INK};letter-spacing:-0.01em;">
          Your report is ready, {greet}.
        </h1>
        <p style="margin:0 0 20px;font:16px/1.6 {FONT_TEXT};color:{INK};">
          A Klar consultant has read your check and approved your readiness report.
          It is a reviewed result, not a raw AI answer.
        </p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
          {items}
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="background:{SIGNAL};border-radius:2px;">
            <a href="{url}" style="display:inline-block;padding:14px 26px;font:700 16px {FONT_TEXT};
                                  color:{INK};text-decoration:none;">Open your report</a>
          </td>
        </tr></table>
        <p style="margin:16px 0 0;font:13px/1.6 {FONT_TEXT};color:{MUTED};">
          Or copy this link: <a href="{url}" style="color:{INK};word-break:break-all;">{url}</a>
        </p>
      </td></tr>
      <tr><td style="padding:20px 28px 28px;">
        <p style="margin:0;padding:14px 16px;background:{GROUND};font:14px/1.6 {FONT_TEXT};color:{INK};border-radius:2px;">
          <strong>En espa&ntilde;ol:</strong> tu informe est&aacute; listo y lo revis&oacute; una persona.
          &Aacute;brelo con el bot&oacute;n de arriba; puedes cambiar el idioma en la p&aacute;gina.
        </p>
      </td></tr>"""

    text = (
        f"Your report is ready, {first or 'there'}.\n\n"
        "A Klar consultant has read your check and approved your readiness report.\n"
        "It is a reviewed result, not a raw AI answer.\n\n"
        "Inside: your readiness score, a month-by-month plan, matching training places\n"
        "from the Bundesagentur fuer Arbeit, and a German CV and cover letter you can edit.\n\n"
        f"Open your report: {_site_url()}/results/{diagnostic_id}\n\n"
        "En espanol: tu informe esta listo y lo reviso una persona.\n\n"
        f"Klar - klaradvisory.de - {CONTACT_EMAIL}\n"
    )
    return Email(
        subject="Your Klar report is ready",
        html=_layout(preheader="A consultant approved your readiness report.", tag="Reviewed", body=body),
        text=text,
    )


def regulatory_update_email(*, summary: str) -> Email:
    safe = escape(summary or "").replace("\n", "<br>")
    body = f"""
      <tr><td style="padding:32px 28px 28px;">
        <h1 style="margin:0 0 12px;font:700 28px/1.15 {FONT_DISPLAY};color:{INK};">
          A rule that affects your plan has changed.
        </h1>
        <p style="margin:0 0 16px;font:16px/1.6 {FONT_TEXT};color:{INK};">{safe}</p>
        <p style="margin:0;font:14px/1.6 {FONT_TEXT};color:{MUTED};">
          A Klar consultant reviewed this change before it was sent. Reply if you are unsure what it means for you.
        </p>
      </td></tr>"""
    text = f"A rule that affects your plan has changed.\n\n{summary}\n\nKlar - {CONTACT_EMAIL}\n"
    return Email(
        subject="Update for your Germany plan",
        html=_layout(preheader="A reviewed change to the rules for your pathway.", tag="Update", body=body),
        text=text,
    )
