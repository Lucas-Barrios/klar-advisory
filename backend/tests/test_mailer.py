"""services.mailer is the only email sender; it must never raise."""

from unittest.mock import MagicMock, patch

import pytest

from services.mailer import RESEND_URL, send_email


@pytest.fixture
def env(monkeypatch):
    for key in ("RESEND_API_KEY", "RESEND_FROM_EMAIL", "RESEND_REPLY_TO"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("RESEND_API_KEY", "k")
    return monkeypatch


def _resp(code):
    r = MagicMock()
    r.status_code = code
    r.text = "body"
    return r


def test_sends_with_defaults(env):
    with patch("services.mailer.httpx.post", return_value=_resp(200)) as post:
        assert send_email(to="a@example.com", subject="S", html="<p>h</p>", text="t") is True
    url, kw = post.call_args[0][0], post.call_args[1]
    assert url == RESEND_URL
    assert kw["headers"]["Authorization"] == "Bearer k"
    assert kw["json"] == {
        "from": "Klar <hello@klaradvisory.de>",
        "to": ["a@example.com"],
        "subject": "S",
        "html": "<p>h</p>",
        "text": "t",
        "reply_to": "hello@klaradvisory.de",
    }


def test_sender_name_and_no_reply_to(env):
    env.setenv("RESEND_FROM_EMAIL", "alerts@klaradvisory.de")
    with patch("services.mailer.httpx.post", return_value=_resp(200)) as post:
        send_email(to="a@example.com", subject="S", html="h", sender_name="Klar Alerts", reply_to=False)
    payload = post.call_args[1]["json"]
    assert payload["from"] == "Klar Alerts <alerts@klaradvisory.de>"
    assert "reply_to" not in payload and "text" not in payload


def test_no_api_key_sends_nothing(env):
    env.delenv("RESEND_API_KEY")
    with patch("services.mailer.httpx.post") as post:
        assert send_email(to="a@example.com", subject="S", html="h") is False
    post.assert_not_called()


def test_rejected_and_network_errors_return_false(env):
    with patch("services.mailer.httpx.post", return_value=_resp(422)):
        assert send_email(to="a@example.com", subject="S", html="h") is False
    with patch("services.mailer.httpx.post", side_effect=OSError("down")):
        assert send_email(to="a@example.com", subject="S", html="h") is False
