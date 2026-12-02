"""Branded transactional email: content, escaping and links."""

from services.email_templates import approval_email, regulatory_update_email


def test_approval_email_links_to_results_and_brand(monkeypatch):
    monkeypatch.setenv("FRONTEND_URL", "https://www.klaradvisory.de")
    monkeypatch.setenv("EMAIL_ASSET_BASE_URL", "https://www.klaradvisory.de")
    msg = approval_email(name="Ana Lopez", diagnostic_id="abc-123")
    assert msg.subject == "Your Klar report is ready"
    assert "https://www.klaradvisory.de/results/abc-123" in msg.html
    assert "https://www.klaradvisory.de/results/abc-123" in msg.text
    assert "/email/klar-wordmark-reversed@3x.png" in msg.html
    assert "Your report is ready, Ana." in msg.html
    assert "#FFC20E" in msg.html  # signal CTA
    assert "hello@klaradvisory.de" in msg.html


def test_approval_email_escapes_the_name():
    msg = approval_email(name="<script>x</script> Smith", diagnostic_id="d1")
    assert "<script>" not in msg.html
    assert "&lt;script&gt;" in msg.html


def test_approval_email_without_name():
    msg = approval_email(name="", diagnostic_id="d1")
    assert "Your report is ready." in msg.html


def test_regulatory_email_escapes_summary():
    msg = regulatory_update_email(summary="New rule <b>now</b>\nsecond line")
    assert "<b>now</b>" not in msg.html
    assert "&lt;b&gt;now&lt;/b&gt;<br>second line" in msg.html


def test_every_language_has_the_same_keys():
    from services.email_templates import COPY

    keys = set(COPY["en"])
    for lang, copy in COPY.items():
        assert set(copy) == keys, lang
        assert len(copy["items"]) == len(COPY["en"]["items"]), lang


def test_approval_email_uses_candidate_language(monkeypatch):
    monkeypatch.setenv("FRONTEND_URL", "https://www.klaradvisory.de")
    msg = approval_email(name="Ana", diagnostic_id="d1", lang="de")
    assert msg.subject == "Dein Klar-Bericht ist fertig"
    assert 'lang="de"' in msg.html
    assert "https://www.klaradvisory.de/results/d1?lang=de" in msg.html
    assert "Dein Bericht ist fertig, Ana." in msg.text
    assert "übersetzen" in msg.html or "&uuml;bersetzen" in msg.html


def test_unknown_language_falls_back_to_english():
    msg = approval_email(name="Ana", diagnostic_id="d1", lang="xx")
    assert msg.subject == "Your Klar report is ready"
    assert "?lang=" not in msg.html
