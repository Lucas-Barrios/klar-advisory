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
from typing import Any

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

# Candidate-facing copy per site language. Informal address (tú, du, tu, você)
# to match the site. Keep keys identical across languages; a test checks this.
COPY: dict[str, dict[str, Any]] = {
    "en": {
        "subject": "Your Klar report is ready",
        "preheader": "A consultant approved your readiness report.",
        "tag": "Reviewed",
        "headline": "Your report is ready, {name}.",
        "intro": "A Klar consultant has read your check and approved your readiness report. It is a reviewed result, not a raw AI answer.",
        "items": [
            "Your readiness score and what it is based on",
            "A month-by-month plan to your Ausbildung start",
            "Matching training places from the Bundesagentur f&uuml;r Arbeit",
            "A German CV and cover letter you can edit",
        ],
        "cta": "Open your report",
        "copy_link": "Or copy this link:",
        "translated_note": "",
        "footer_tagline": "from anywhere to a training contract in Germany",
        "footer_why": "You get this email because you took the Klar check. Reply to it with any question; a person reads every reply.",
    },
    "es": {
        "subject": "Tu informe de Klar está listo",
        "preheader": "Una persona de Klar revisó y aprobó tu informe.",
        "tag": "Revisado",
        "headline": "Tu informe está listo, {name}.",
        "intro": "Una persona del equipo de Klar leyó tu chequeo y aprobó tu informe. Es un resultado revisado, no una respuesta automática de IA.",
        "items": [
            "Tu puntuación y en qué se basa",
            "Un plan mes a mes hasta el inicio de tu Ausbildung",
            "Plazas de formación de la Bundesagentur f&uuml;r Arbeit que encajan contigo",
            "Un CV y una carta de presentación en alemán que puedes editar",
        ],
        "cta": "Abrir mi informe",
        "copy_link": "O copia este enlace:",
        "translated_note": "Revisamos el informe en inglés y lo tradujimos al español. Si algo no está claro, responde a este correo.",
        "footer_tagline": "de cualquier lugar a un contrato de formación en Alemania",
        "footer_why": "Recibes este correo porque hiciste el chequeo de Klar. Responde con cualquier pregunta; una persona lee cada respuesta.",
    },
    "de": {
        "subject": "Dein Klar-Bericht ist fertig",
        "preheader": "Eine Beraterin oder ein Berater hat deinen Bericht geprüft.",
        "tag": "Geprüft",
        "headline": "Dein Bericht ist fertig, {name}.",
        "intro": "Jemand aus dem Klar-Team hat deinen Check gelesen und deinen Bericht freigegeben. Das ist ein geprüftes Ergebnis, keine reine KI-Antwort.",
        "items": [
            "Deine Punktzahl und worauf sie beruht",
            "Ein Plan Monat für Monat bis zum Start deiner Ausbildung",
            "Passende Ausbildungsplätze der Bundesagentur f&uuml;r Arbeit",
            "Ein deutscher Lebenslauf und ein Anschreiben zum Bearbeiten",
        ],
        "cta": "Bericht öffnen",
        "copy_link": "Oder kopiere diesen Link:",
        "translated_note": "Wir prüfen Berichte auf Englisch und übersetzen sie danach ins Deutsche. Wenn etwas unklar ist, antworte einfach auf diese E-Mail.",
        "footer_tagline": "von überall zum Ausbildungsvertrag in Deutschland",
        "footer_why": "Du bekommst diese E-Mail, weil du den Klar-Check gemacht hast. Antworte bei Fragen einfach; jede Antwort liest ein Mensch.",
    },
    "fr": {
        "subject": "Ton rapport Klar est prêt",
        "preheader": "Une personne de Klar a vérifié et validé ton rapport.",
        "tag": "Vérifié",
        "headline": "Ton rapport est prêt, {name}.",
        "intro": "Une personne de l’équipe Klar a lu ton test et validé ton rapport. C’est un résultat vérifié, pas une réponse brute d’IA.",
        "items": [
            "Ton score et ce sur quoi il repose",
            "Un plan mois par mois jusqu’au début de ton Ausbildung",
            "Des places de formation de la Bundesagentur f&uuml;r Arbeit qui te correspondent",
            "Un CV et une lettre de motivation en allemand, modifiables",
        ],
        "cta": "Ouvrir mon rapport",
        "copy_link": "Ou copie ce lien :",
        "translated_note": "Nous vérifions les rapports en anglais, puis nous les traduisons en français. Si quelque chose n’est pas clair, réponds à cet e-mail.",
        "footer_tagline": "de n’importe où vers un contrat de formation en Allemagne",
        "footer_why": "Tu reçois cet e-mail parce que tu as fait le test Klar. Réponds-y pour toute question ; une personne lit chaque réponse.",
    },
    "pt": {
        "subject": "Seu relatório da Klar está pronto",
        "preheader": "Uma pessoa da Klar revisou e aprovou seu relatório.",
        "tag": "Revisado",
        "headline": "Seu relatório está pronto, {name}.",
        "intro": "Uma pessoa da equipe Klar leu seu teste e aprovou seu relatório. É um resultado revisado, não uma resposta automática de IA.",
        "items": [
            "Sua pontuação e no que ela se baseia",
            "Um plano mês a mês até o início da sua Ausbildung",
            "Vagas de formação da Bundesagentur f&uuml;r Arbeit que combinam com você",
            "Um currículo e uma carta de apresentação em alemão que você pode editar",
        ],
        "cta": "Abrir meu relatório",
        "copy_link": "Ou copie este link:",
        "translated_note": "Revisamos os relatórios em inglês e depois traduzimos para o português. Se algo não estiver claro, responda a este e-mail.",
        "footer_tagline": "de qualquer lugar a um contrato de formação na Alemanha",
        "footer_why": "Você recebe este e-mail porque fez o teste da Klar. Responda com qualquer dúvida; uma pessoa lê cada resposta.",
    },
}
LANGUAGES = tuple(COPY)


def _asset_base() -> str:
    return os.getenv("EMAIL_ASSET_BASE_URL", "https://www.klaradvisory.de").rstrip("/")


def _site_url() -> str:
    return os.getenv("FRONTEND_URL", "https://www.klaradvisory.de").rstrip("/")


@dataclass(frozen=True)
class Email:
    subject: str
    html: str
    text: str


def _layout(*, preheader: str, tag: str, body: str, lang: str = "en") -> str:
    """Wrap body rows in the Klar frame. `body` is trusted HTML built here."""
    logo = f"{_asset_base()}/email/klar-wordmark-reversed@3x.png"
    site = _site_url()
    c = COPY.get(lang, COPY["en"])
    return f"""<!DOCTYPE html>
<html lang="{lang}">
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
          Klar &middot; {c["footer_tagline"]}<br>
          <a href="{site}" style="color:{MUTED};">klaradvisory.de</a> &middot;
          <a href="mailto:{CONTACT_EMAIL}" style="color:{MUTED};">{CONTACT_EMAIL}</a>
        </p>
        <p style="margin:8px 0 0;font:12px/1.6 {FONT_TEXT};color:{MUTED};">
          {c["footer_why"]}
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>"""


def approval_email(*, name: str | None, diagnostic_id: str, lang: str = "en") -> Email:
    c = COPY.get(lang, COPY["en"])
    lang = lang if lang in COPY else "en"
    first = (name or "").split()[0] if (name or "").strip() else ""
    headline = c["headline"].replace("{name}", first) if first else c["headline"].replace(", {name}", "")
    suffix = "" if lang == "en" else f"?lang={lang}"
    url = f"{_site_url()}/results/{escape(diagnostic_id)}{suffix}"

    items = "".join(
        f'<tr><td valign="top" style="padding:3px 10px 3px 0;font:15px/1.6 {FONT_TEXT};color:{MUTED};">&#9632;</td>'
        f'<td style="padding:3px 0;font:15px/1.6 {FONT_TEXT};color:{INK};">{line}</td></tr>'
        for line in c["items"]
    )
    note = ""
    if c["translated_note"]:
        note = f"""
      <tr><td style="padding:20px 28px 28px;">
        <p style="margin:0;padding:14px 16px;background:{GROUND};font:14px/1.6 {FONT_TEXT};color:{INK};border-radius:2px;">
          {escape(c["translated_note"])}
        </p>
      </td></tr>"""
    body = f"""
      <tr><td style="padding:32px 28px {"8px" if note else "28px"};">
        <h1 style="margin:0 0 12px;font:700 30px/1.1 {FONT_DISPLAY};color:{INK};letter-spacing:-0.01em;">
          {escape(headline)}
        </h1>
        <p style="margin:0 0 20px;font:16px/1.6 {FONT_TEXT};color:{INK};">{escape(c["intro"])}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
          {items}
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="background:{SIGNAL};border-radius:2px;">
            <a href="{url}" style="display:inline-block;padding:14px 26px;font:700 16px {FONT_TEXT};
                                  color:{INK};text-decoration:none;">{escape(c["cta"])}</a>
          </td>
        </tr></table>
        <p style="margin:16px 0 0;font:13px/1.6 {FONT_TEXT};color:{MUTED};">
          {escape(c["copy_link"])} <a href="{url}" style="color:{INK};word-break:break-all;">{url}</a>
        </p>
      </td></tr>{note}"""

    plain_url = f"{_site_url()}/results/{diagnostic_id}{suffix}"
    plain_items = "\n".join("- " + line.replace("&uuml;", "ü") for line in c["items"])
    text = (
        headline
        + "\n\n"
        + c["intro"]
        + "\n\n"
        + plain_items
        + "\n\n"
        + f"{c['cta']}: {plain_url}\n\n"
        + (c["translated_note"] + "\n\n" if c["translated_note"] else "")
        + f"Klar - klaradvisory.de - {CONTACT_EMAIL}\n"
    )
    return Email(
        subject=c["subject"],
        html=_layout(preheader=c["preheader"], tag=c["tag"], body=body, lang=lang),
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


def consultant_review_email(
    *,
    diagnostic_id: str,
    first_name: str,
    details: dict[str, Any],
    review_url: str,
) -> Email:
    """Internal: tells the consultant a new report is waiting for approval.

    Carries only what is needed to triage (first name, country, occupation,
    German level, draft score, language), not contact details.
    """
    rows = [
        ("Candidate", first_name or "(no name)"),
        ("Country", details.get("country") or "-"),
        ("Pathway", details.get("pathway") or "-"),
        ("Occupation", details.get("target_occupation") or "-"),
        ("German", details.get("german_level") or "-"),
        ("Draft score", str(details.get("overall_score")) if details.get("overall_score") is not None else "-"),
        ("Language", (details.get("preferred_language") or "en").upper()),
    ]
    table = "".join(
        f'<tr><td style="padding:6px 16px 6px 0;font:14px/1.5 {FONT_TEXT};color:{MUTED};white-space:nowrap;">{escape(k)}</td>'
        f'<td style="padding:6px 0;font:14px/1.5 {FONT_TEXT};color:{INK};">{escape(str(v))}</td></tr>'
        for k, v in rows
    )
    body = f"""
      <tr><td style="padding:32px 28px 28px;">
        <h1 style="margin:0 0 12px;font:700 28px/1.15 {FONT_DISPLAY};color:{INK};">A report is waiting for your review.</h1>
        <p style="margin:0 0 16px;font:16px/1.6 {FONT_TEXT};color:{INK};">
          The candidate gets nothing until you approve it.
        </p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">{table}</table>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="background:{SIGNAL};border-radius:2px;">
            <a href="{escape(review_url)}" style="display:inline-block;padding:14px 26px;font:700 16px {FONT_TEXT};color:{INK};text-decoration:none;">Open the review queue</a>
          </td>
        </tr></table>
        <p style="margin:16px 0 0;font:12px/1.6 {FONT_TEXT};color:{MUTED};">Report ID {escape(diagnostic_id)}</p>
      </td></tr>"""
    text = (
        "A report is waiting for your review. The candidate gets nothing until you approve it.\n\n"
        + "\n".join(f"{k}: {v}" for k, v in rows)
        + f"\n\nReview queue: {review_url}\nReport ID {diagnostic_id}\n"
    )
    return Email(
        subject=f"Review needed: {first_name or 'new candidate'} ({details.get('country') or 'unknown country'})",
        html=_layout(preheader="A new Klar report is pending approval.", tag="Pending", body=body),
        text=text,
    )
