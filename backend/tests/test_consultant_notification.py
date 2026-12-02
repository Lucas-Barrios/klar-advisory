"""The consultant is emailed when a new report is waiting for review."""

import asyncio

import services.mailer as mailer
import services.notifications as notifications
from services.email_templates import consultant_review_email


class FakeResp:
    def __init__(self, code=200):
        self.status_code = code


class FakeClient:
    calls: list = []
    fail_hosts: set = set()

    def __init__(self, *a, **kw):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    async def post(self, url, **kw):
        FakeClient.calls.append((url, kw))
        if any(h in url for h in FakeClient.fail_hosts):
            raise OSError("Name or service not known")
        return FakeResp()


def fake_post(url, **kw):
    FakeClient.calls.append((url, kw))
    return FakeResp()


def run(monkeypatch, env):
    FakeClient.calls = []
    for k in ("RESEND_API_KEY", "N8N_WEBHOOK_URL", "CONSULTANT_EMAIL", "ADMIN_URL"):
        monkeypatch.delenv(k, raising=False)
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(notifications.httpx, "AsyncClient", FakeClient)
    monkeypatch.setattr(mailer.httpx, "post", fake_post)
    asyncio.run(
        notifications.notify_review_pending(
            "d1",
            "Ana Lopez",
            "ana@example.com",
            "ausbildung",
            "rid",
            {"country": "Brazil", "german_level": "B1", "overall_score": 63, "preferred_language": "pt"},
        )
    )
    return FakeClient.calls


def test_emails_consultant_without_n8n(monkeypatch):
    calls = run(monkeypatch, {"RESEND_API_KEY": "k", "ADMIN_URL": "https://www.klaradvisory.de"})
    assert len(calls) == 1
    url, kw = calls[0]
    assert url == "https://api.resend.com/emails"
    assert kw["json"]["to"] == ["hello@klaradvisory.de"]
    assert "Ana" in kw["json"]["subject"] and "Brazil" in kw["json"]["subject"]
    assert "https://www.klaradvisory.de/admin" in kw["json"]["html"]
    assert "ana@example.com" not in kw["json"]["html"]  # no contact details in the alert


def test_dead_n8n_does_not_block_the_email(monkeypatch):
    FakeClient.fail_hosts = {"n8n.example"}
    calls = run(monkeypatch, {"RESEND_API_KEY": "k", "N8N_WEBHOOK_URL": "https://n8n.example/webhook/x"})
    FakeClient.fail_hosts = set()
    assert calls[0][0] == "https://api.resend.com/emails"
    assert calls[1][0].startswith("https://n8n.example")


def test_consultant_address_is_configurable(monkeypatch):
    calls = run(monkeypatch, {"RESEND_API_KEY": "k", "CONSULTANT_EMAIL": "review@klaradvisory.de"})
    assert calls[0][1]["json"]["to"] == ["review@klaradvisory.de"]


def test_review_email_escapes_and_handles_missing_fields():
    msg = consultant_review_email(diagnostic_id="d1", first_name="<b>x</b>", details={}, review_url="https://k/admin")
    assert "<b>x</b>" not in msg.html and "&lt;b&gt;" in msg.html
    assert "Draft score" in msg.text


def test_review_email_shows_occupation_name_not_slug():
    msg = consultant_review_email(
        diagnostic_id="d1",
        first_name="Ana",
        details={"target_occupation": "koch", "occupation": "Cook (Koch/Köchin)"},
        review_url="https://k/admin",
    )
    assert "Cook (Koch/Köchin)" in msg.text
    assert "koch\n" not in msg.text


def test_occupation_display_name():
    from services.candidate_intake import occupation_display_name

    assert occupation_display_name({"slug": "koch", "label_en": "Cook", "beruf": "Koch/Köchin"}) == "Cook (Koch/Köchin)"
    assert occupation_display_name({"slug": "x", "label_en": None, "beruf": "Bäcker/in"}) == "Bäcker/in"
    assert occupation_display_name(None) is None
