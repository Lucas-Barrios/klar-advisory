"""Access links (any device) and consultant-confirmed German level updates."""

import asyncio
import os
from contextlib import ExitStack
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

import routers.diagnostic as diagnostic_router
from main import app
from services.candidate_access import candidate_token_valid, issue_access_token
from services.candidate_email import approval_email
from services.progress_auth import generate_progress_token, hash_progress_token
from tests.fake_db import FakeDB

ADMIN = {"Authorization": "Bearer test-admin-token"}
TARGETS = ("routers.pipeline_admin.get_supabase", "routers.diagnostic.get_supabase", "services.admin_auth.get_supabase")


class JoiningDB(FakeDB):
    """diagnostics -> students embed, as PostgREST does for select('..., students(...)')."""

    def table(self, name):
        query = super().table(name)
        if name != "diagnostics":
            return query
        db, original = self, query.execute

        def execute():
            result = original()
            if isinstance(result.data, dict):
                student = next((s for s in db.rows("students") if s["id"] == result.data.get("student_id")), None)
                result.data = {**result.data, "students": student}
            return result

        query.execute = execute
        return query


@pytest.fixture
def env():
    db = JoiningDB()
    with ExitStack() as stack:
        stack.enter_context(patch.dict(os.environ, {"ADMIN_API_TOKEN": "test-admin-token"}))
        for target in TARGETS:
            stack.enter_context(patch(target, return_value=db))
        yield TestClient(app), db


def seed(db, *, email="Rosa.Quispe@Example.com", german="A2"):
    device_token = generate_progress_token()
    student = db.table("students").insert({
        "name": "Rosa Quispe", "email": email, "pathway": "ausbildung", "german_level": german,
        "german_certified": False, "employer_sharing_consent": True, "has_school_leaving_certificate": True,
        "age": 24, "trade_interests": ["hospitality"],
    }).execute().data[0]
    diagnostic = db.table("diagnostics").insert({
        "student_id": student["id"], "status": "approved", "progress_token_hash": hash_progress_token(device_token),
    }).execute().data[0]
    return student, diagnostic, device_token


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


# --- tokens -------------------------------------------------------------------

def test_emailed_token_is_stored_hashed_and_expires():
    db = FakeDB()
    _, diagnostic, device = seed(db)
    t0 = datetime(2026, 12, 2, tzinfo=timezone.utc)
    token = issue_access_token(db, diagnostic["id"], "email_link", now=t0)
    row = db.rows("candidate_access_tokens")[0]
    assert token not in repr(row), "plain token must never be stored"
    assert candidate_token_valid(db, diagnostic, token, now=t0 + timedelta(days=29))
    assert not candidate_token_valid(db, diagnostic, token, now=t0 + timedelta(days=31))
    assert candidate_token_valid(db, diagnostic, device, now=t0 + timedelta(days=400)), "device token still works"


def test_token_is_bound_to_its_diagnostic():
    db = FakeDB()
    _, d1, _ = seed(db)
    _, d2, _ = seed(db, email="other@example.com")
    token = issue_access_token(db, d1["id"], "email_link")
    assert not candidate_token_valid(db, d2, token)
    assert not candidate_token_valid(db, d1, "not-a-token")
    assert not candidate_token_valid(db, d1, None)


def test_missing_token_table_falls_back_to_device_token_only():
    class NoTable(FakeDB):
        def table(self, name):
            if name == "candidate_access_tokens":
                raise RuntimeError("relation does not exist")
            return super().table(name)

    db = NoTable()
    _, diagnostic, device = seed(db)
    assert candidate_token_valid(db, diagnostic, device)
    assert not candidate_token_valid(db, diagnostic, "anything")


def test_emailed_token_authorises_changes_on_another_device(env):
    client, db = env
    _, diagnostic, _ = seed(db)
    token = issue_access_token(db, diagnostic["id"], "approval_email")
    resp = client.patch(f"/api/diagnostic/{diagnostic['id']}/progress", headers=bearer(token),
                        json={"completed_tasks": ["documents"]})
    assert resp.status_code == 200, resp.text
    consent = client.patch(f"/api/diagnostic/{diagnostic['id']}/pool-consent", headers=bearer(token),
                           json={"employer_sharing_consent": False})
    assert consent.status_code == 200, consent.text
    assert client.patch(f"/api/diagnostic/{diagnostic['id']}/progress", headers=bearer("wrong"),
                        json={"completed_tasks": []}).status_code == 403


# --- access link request ----------------------------------------------------------

def test_access_link_same_answer_whether_or_not_email_matches(env):
    client, db = env
    _, diagnostic, _ = seed(db)
    with patch.object(diagnostic_router, "send_email", new=AsyncMock(return_value=True)) as send:
        hit = client.post(f"/api/diagnostic/{diagnostic['id']}/access-link", json={"email": " rosa.quispe@example.COM "})
        miss = client.post(f"/api/diagnostic/{diagnostic['id']}/access-link", json={"email": "someone@else.com"})
        bad_id = client.post("/api/diagnostic/nope/access-link", json={"email": "rosa.quispe@example.com"})
    assert hit.status_code == miss.status_code == bad_id.status_code == 202
    assert hit.json() == miss.json() == bad_id.json()
    assert send.await_count == 1, "only the matching request sends"
    to, _subject, html_body = send.await_args.args
    assert to == "rosa.quispe@example.com"
    link_token = html_body.split("#access=")[1].split('"')[0]
    assert candidate_token_valid(db, diagnostic, link_token)
    assert len(db.rows("candidate_access_tokens")) == 1


def test_approval_email_carries_a_working_link(env):
    _, db = env
    _, diagnostic, _ = seed(db)
    with patch.object(diagnostic_router, "send_email", new=AsyncMock(return_value=True)) as send:
        asyncio.run(diagnostic_router.notify_student_approved(diagnostic["id"], "Rosa Quispe", "rosa@example.com"))
    html_body = send.await_args.args[2]
    assert f"/results/{diagnostic['id']}#access=" in html_body
    token = html_body.split("#access=")[1].split('"')[0]
    assert candidate_token_valid(db, diagnostic, token)


def test_approval_email_escapes_names():
    _, html_body = approval_email('<img src=x onerror="x">', "https://klar.example/results/1#access=t")
    assert "<img" not in html_body and "&lt;img" in html_body


# --- German level update ---------------------------------------------------------

def test_german_level_update_needs_candidate_token(env):
    client, db = env
    _, diagnostic, _ = seed(db)
    url = f"/api/diagnostic/{diagnostic['id']}/profile-updates/german-level"
    assert client.post(url, json={"german_level": "B1"}).status_code == 401
    assert client.post(url, headers=bearer("nope"), json={"german_level": "B1"}).status_code == 403
    assert client.post(url, headers=ADMIN, json={"german_level": "X9"}).status_code in (403, 422)


def test_update_request_flow_approve(env):
    client, db = env
    student, diagnostic, device = seed(db)
    url = f"/api/diagnostic/{diagnostic['id']}/profile-updates/german-level"
    first = client.post(url, headers=bearer(device), json={"german_level": "B1", "certified": False})
    second = client.post(url, headers=bearer(device), json={"german_level": "B1", "certified": True})
    assert first.status_code == second.status_code == 201
    statuses = sorted(r["status"] for r in db.rows("profile_update_requests"))
    assert statuses == ["pending", "superseded"], "newer request replaces the open one"
    assert db.rows("students")[0]["german_level"] == "A2", "profile unchanged until a consultant confirms"

    result = client.get(f"/api/diagnostic/{diagnostic['id']}/result").json()
    assert result["profile_update"] == {"field": "german_level", "requested_value": "B1", "certified": True,
                                        "status": "pending", "created_at": result["profile_update"]["created_at"]}

    queue = client.get("/api/admin/profile-updates", headers=ADMIN).json()
    assert len(queue) == 1 and queue[0]["student"]["german_level"] == "A2"
    decided = client.post(f"/api/admin/profile-updates/{queue[0]['id']}/decision", headers=ADMIN,
                          json={"decision": "approve"})
    assert decided.json()["status"] == "approved"
    updated = db.rows("students")[0]
    assert updated["german_level"] == "B1" and updated["german_certified"] is True
    assert client.post(f"/api/admin/profile-updates/{queue[0]['id']}/decision", headers=ADMIN,
                       json={"decision": "reject"}).status_code == 409

    after = client.get(f"/api/diagnostic/{diagnostic['id']}/result").json()
    assert after["profile_update"] is None, "approved updates live in the profile, not as a request"
    german = next(t for t in after["journey"]["preparation"] if t["key"] == "german_level")
    assert german["status"] == "done"
    actions = [r["action"] for r in db.rows("audit_log")]
    assert "profile_update_requested" in actions and "profile_update_approved" in actions


def test_update_request_reject_keeps_profile(env):
    client, db = env
    _, diagnostic, device = seed(db)
    client.post(f"/api/diagnostic/{diagnostic['id']}/profile-updates/german-level", headers=bearer(device),
                json={"german_level": "C1"})
    req = client.get("/api/admin/profile-updates", headers=ADMIN).json()[0]
    client.post(f"/api/admin/profile-updates/{req['id']}/decision", headers=ADMIN,
                json={"decision": "reject", "note": "no certificate yet"})
    assert db.rows("students")[0]["german_level"] == "A2"
    result = client.get(f"/api/diagnostic/{diagnostic['id']}/result").json()
    assert result["profile_update"]["status"] == "rejected"
    assert "no certificate yet" not in str(result), "consultant notes stay internal"


def test_profile_update_queue_requires_admin(env):
    client, _ = env
    assert client.get("/api/admin/profile-updates").status_code in (401, 403)
