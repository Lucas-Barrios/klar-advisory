"""End-to-end API tests for the B2B2C pipeline against an in-memory database:
consultant onboards an employer, proposes a candidate, the employer decides,
fees accrue at milestones, and candidate consent and privacy hold throughout."""

import os
from contextlib import ExitStack
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from main import app
from services.progress_auth import generate_progress_token, hash_progress_token
from tests.fake_db import FakeDB

ADMIN = {"Authorization": "Bearer test-admin-token"}

PATCH_TARGETS = (
    "routers.pipeline_admin.get_supabase",
    "routers.employer.get_supabase",
    "routers.diagnostic.get_supabase",
    "services.employer_auth.get_supabase",
    "services.admin_auth.get_supabase",
)


@pytest.fixture
def env():
    db = FakeDB()
    with ExitStack() as stack:
        stack.enter_context(patch.dict(os.environ, {"ADMIN_API_TOKEN": "test-admin-token"}))
        for target in PATCH_TARGETS:
            stack.enter_context(patch(target, return_value=db))
        yield TestClient(app), db


def seed_candidate(db: FakeDB, *, consent=True, german="B1", trades=("hospitality",), consent_version=2):
    token = generate_progress_token()
    student = (
        db.table("students")
        .insert(
            {
                "name": "Valentina Gómez Ruiz",
                "email": "valentina@example.com",
                "country": "Colombia",
                "age": 22,
                "pathway": "ausbildung",
                "german_level": german,
                "education_level": "high_school",
                "work_experience_years": 1,
                "timeline": "6_months",
                "financial_situation": "private detail",
                "employer_sharing_consent": consent,
                "employer_sharing_consent_version": consent_version if consent else None,
                "trade_interests": list(trades),
                "has_school_leaving_certificate": True,
                "german_course_enrolled": True,
            }
        )
        .execute()
        .data[0]
    )
    diagnostic = (
        db.table("diagnostics")
        .insert(
            {
                "student_id": student["id"],
                "status": "approved",
                "overall_score": 75,
                "financial_score": 30,
                "progress_token_hash": hash_progress_token(token),
            }
        )
        .execute()
        .data[0]
    )
    return student, diagnostic, token


def onboard_employer(client):
    employer = client.post(
        "/api/admin/employers",
        headers=ADMIN,
        json={
            "legal_name": "Hotel Spree GmbH",
            "city": "Berlin",
            "sector": "hospitality",
            "status": "loi",
        },
    ).json()
    issued = client.post(f"/api/admin/employers/{employer['id']}/tokens", headers=ADMIN, json={"label": "HR"}).json()
    position = client.post(
        f"/api/admin/employers/{employer['id']}/positions",
        headers=ADMIN,
        json={
            "beruf": "Hotelfachmann/-frau",
            "trade_cluster": "hospitality",
            "start_date": "2027-09-01",
            "min_german_level": "B1",
        },
    ).json()
    return employer, {"Authorization": f"Bearer {issued['token']}"}, position, issued


def test_admin_endpoints_require_auth(env):
    client, _ = env
    assert client.get("/api/admin/employers").status_code == 401
    assert client.get("/api/admin/pool").status_code == 401


def test_token_is_shown_once_and_only_hash_stored(env):
    client, db = env
    _, _, _, issued = onboard_employer(client)
    stored = db.rows("employer_access_tokens")[0]
    assert issued["token"].startswith("klar_emp_")
    assert issued["token"] not in str(stored)
    assert len(stored["token_hash"]) == 64


def test_full_pipeline_to_probation_accrues_fees(env):
    client, db = env
    employer, emp, position, _ = onboard_employer(client)
    student, _, _ = seed_candidate(db)

    pool = client.get("/api/admin/pool", headers=ADMIN).json()
    assert [p["student"]["id"] for p in pool] == [student["id"]]

    suggestions = client.get(f"/api/admin/positions/{position['id']}/suggestions", headers=ADMIN).json()
    assert suggestions[0]["student"]["id"] == student["id"]
    assert suggestions[0]["match"]["score"] > 0

    intro = client.post(
        "/api/admin/introductions",
        headers=ADMIN,
        json={
            "position_id": position["id"],
            "student_id": student["id"],
            "consultant_note": "Strong B1",
        },
    ).json()
    assert intro["status"] == "proposed"

    # Not visible to the employer until a consultant shares it.
    assert client.get("/api/employer/candidates", headers=emp).json() == []
    assert client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": "shared"}).status_code == 200

    cards = client.get("/api/employer/candidates", headers=emp).json()
    assert len(cards) == 1
    card_text = str(cards[0])
    assert cards[0]["candidate"]["first_name"] == "Valentina"
    for secret in ("valentina@example.com", "Gómez", "private detail", "financial"):
        assert secret not in card_text

    for decision in ("interested", "interviewing"):
        r = client.post(f"/api/employer/candidates/{intro['id']}/decision", headers=emp, json={"decision": decision})
        assert r.status_code == 200 and r.json()["fee_eur_cents"] is None
    r = client.post(f"/api/employer/candidates/{intro['id']}/decision", headers=emp, json={"decision": "contract_signed"})
    assert r.json()["fee_eur_cents"] == 100_000

    # Employer cannot self-report later milestones.
    assert client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=emp, json={"to": "visa_granted"}).status_code in (
        401,
        403,
    )
    for step in ("visa_granted", "started", "probation_passed"):
        assert client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": step}).status_code == 200

    ledger = client.get("/api/admin/fees", headers=ADMIN).json()
    assert sorted(e["milestone"] for e in ledger["events"]) == ["contract_signed", "probation_passed", "started"]
    assert ledger["totals_eur_cents"]["due"] == 450_000

    fee_id = ledger["events"][0]["id"]
    client.patch(f"/api/admin/fees/{fee_id}", headers=ADMIN, json={"status": "paid"})
    summary = client.get("/api/admin/pipeline/summary", headers=ADMIN).json()
    assert summary["introductions_by_status"] == {"probation_passed": 1}
    assert summary["fees_eur_cents"]["paid"] > 0


def test_invalid_transitions_return_409(env):
    client, db = env
    _, emp, position, _ = onboard_employer(client)
    student, _, _ = seed_candidate(db)
    intro = client.post("/api/admin/introductions", headers=ADMIN, json={"position_id": position["id"], "student_id": student["id"]}).json()
    client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": "shared"})
    r = client.post(f"/api/employer/candidates/{intro['id']}/decision", headers=emp, json={"decision": "contract_signed"})
    assert r.status_code == 409


def test_ineligible_or_blocked_candidates_cannot_be_introduced(env):
    client, db = env
    _, _, position, _ = onboard_employer(client)
    no_consent, _, _ = seed_candidate(db, consent=False)
    low_german, _, _ = seed_candidate(db, german="A1")
    for s in (no_consent, low_german):
        r = client.post("/api/admin/introductions", headers=ADMIN, json={"position_id": position["id"], "student_id": s["id"]})
        assert r.status_code == 409
    assert client.get("/api/admin/pool", headers=ADMIN).json() == []


def test_employers_are_isolated(env):
    client, db = env
    _, emp_a, position_a, _ = onboard_employer(client)
    _, emp_b, _, _ = onboard_employer(client)
    student, _, _ = seed_candidate(db)
    intro = client.post(
        "/api/admin/introductions", headers=ADMIN, json={"position_id": position_a["id"], "student_id": student["id"]}
    ).json()
    client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": "shared"})

    assert client.get("/api/employer/candidates", headers=emp_b).json() == []
    r = client.post(f"/api/employer/candidates/{intro['id']}/decision", headers=emp_b, json={"decision": "interested"})
    assert r.status_code == 404
    assert client.patch(f"/api/employer/positions/{position_a['id']}", headers=emp_b, json={"seats": 3}).status_code == 404


def test_revoked_or_unknown_token_is_rejected(env):
    client, _ = env
    _, emp, _, issued = onboard_employer(client)
    assert client.get("/api/employer/me", headers=emp).status_code == 200
    client.post(f"/api/admin/employer-tokens/{issued['token_id']}/revoke", headers=ADMIN)
    assert client.get("/api/employer/me", headers=emp).status_code == 403
    assert client.get("/api/employer/me", headers={"Authorization": "Bearer klar_emp_nope"}).status_code == 403
    assert client.get("/api/employer/me").status_code == 401


def test_consent_withdrawal_closes_open_introductions_and_hides_profile(env):
    client, db = env
    _, emp, position, _ = onboard_employer(client)
    student, diagnostic, token = seed_candidate(db)
    intro = client.post("/api/admin/introductions", headers=ADMIN, json={"position_id": position["id"], "student_id": student["id"]}).json()
    client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": "shared"})

    # Wrong token cannot change consent.
    assert (
        client.patch(
            f"/api/diagnostic/{diagnostic['id']}/pool-consent",
            json={"employer_sharing_consent": False},
            headers={"Authorization": "Bearer wrong"},
        ).status_code
        == 403
    )
    r = client.patch(
        f"/api/diagnostic/{diagnostic['id']}/pool-consent",
        json={"employer_sharing_consent": False},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert r.status_code == 200

    assert db.rows("introductions")[0]["status"] == "closed"
    assert db.rows("introductions")[0]["closed_reason"] == "candidate_withdrew_consent"
    assert client.get("/api/employer/candidates", headers=emp).json() == []
    assert client.get("/api/admin/pool", headers=ADMIN).json() == []


def test_paused_employer_loses_access(env):
    client, _ = env
    employer, emp, _, _ = onboard_employer(client)
    client.patch(f"/api/admin/employers/{employer['id']}", headers=ADMIN, json={"status": "paused"})
    assert client.get("/api/employer/me", headers=emp).status_code == 403


def test_stale_transition_is_rejected_and_creates_no_second_fee(env):
    """Compare-and-set: a transition based on an outdated status must not double-bill."""
    from services.introductions import apply_transition
    from fastapi import HTTPException

    client, db = env
    _, emp, position, _ = onboard_employer(client)
    student, _, _ = seed_candidate(db)
    intro = client.post("/api/admin/introductions", headers=ADMIN, json={"position_id": position["id"], "student_id": student["id"]}).json()
    for step in ("shared", "interested", "interviewing"):
        client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": step})
    stale = dict(db.rows("introductions")[0])  # snapshot at 'interviewing'
    client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": "contract_signed"})

    with pytest.raises(HTTPException) as exc:
        apply_transition(db, stale, "contract_signed", actor="admin")
    assert exc.value.status_code == 409
    assert len(db.rows("fee_events")) == 1


def _share(client, position, student):
    intro = client.post(
        "/api/admin/introductions",
        headers=ADMIN,
        json={"position_id": position["id"], "student_id": student["id"], "consultant_note": "Strong B1"},
    ).json()
    client.post(f"/api/admin/introductions/{intro['id']}/transition", headers=ADMIN, json={"to": "shared"})


def test_first_consent_text_limits_the_card_until_the_candidate_agrees_again(env):
    client, db = env
    _, emp, position, _ = onboard_employer(client)
    student, diagnostic, token = seed_candidate(db, consent_version=None)
    _share(client, position, student)

    card = client.get("/api/employer/candidates", headers=emp).json()[0]
    shown = {k for k, v in card["candidate"].items() if v not in (None, [])}
    assert shown == {"first_name", "country", "german_level", "education_level"}
    assert card["match_score"] is None and card["match_reasons"] == [] and card["consultant_note"] is None
    assert card["readiness"]["overall_score"] == 75

    r = client.patch(
        f"/api/diagnostic/{diagnostic['id']}/pool-consent",
        json={"employer_sharing_consent": True, "consent_version": 2},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert r.status_code == 200
    card = client.get("/api/employer/candidates", headers=emp).json()[0]
    assert card["candidate"]["age"] == 22
    assert card["consultant_note"] == "Strong B1"


def test_withdrawing_consent_clears_its_version(env):
    client, db = env
    _, diagnostic, token = seed_candidate(db)
    client.patch(
        f"/api/diagnostic/{diagnostic['id']}/pool-consent",
        json={"employer_sharing_consent": False, "consent_version": 2},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert db.rows("students")[0]["employer_sharing_consent_version"] is None


def test_documents_use_the_surname_only_with_the_candidates_token():
    from routers.diagnostic import _document_student

    token = generate_progress_token()
    record = {"progress_token_hash": hash_progress_token(token), "students": {"name": "Valentina Gómez Ruiz"}}
    assert _document_student(record, f"Bearer {token}")["name"] == "Valentina Gómez Ruiz"
    for header in (None, "Bearer wrong"):
        assert "Gómez" not in str(_document_student(record, header))
    assert record["students"]["name"] == "Valentina Gómez Ruiz"


def test_consent_versions_match_between_frontend_and_backend():
    import re
    from pathlib import Path

    from services.introductions import FULL_CARD_CONSENT_VERSION

    card = (Path(__file__).parents[2] / "frontend/components/PoolConsentCard.tsx").read_text(encoding="utf-8")
    assert int(re.search(r"CONSENT_TEXT_VERSION = (\d+)", card).group(1)) >= FULL_CARD_CONSENT_VERSION
