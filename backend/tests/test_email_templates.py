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
    assert "Your report is ready, there." in msg.html


def test_regulatory_email_escapes_summary():
    msg = regulatory_update_email(summary='New rule <b>now</b>\nsecond line')
    assert "<b>now</b>" not in msg.html
    assert "&lt;b&gt;now&lt;/b&gt;<br>second line" in msg.html
