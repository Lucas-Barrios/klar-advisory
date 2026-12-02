"""Intake v2: Ausbildung-only form, trades list, instant precheck, waitlist."""

import re
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

import routers.diagnostic as diagnostic_router
from main import app
from services.candidate_intake import apply_intake_v2
from services.eligibility import evaluate_intake_precheck
from services.trades import DEFAULT_TRADES, active_trades
from tests.fake_db import FakeDB

MIGRATION = Path(__file__).resolve().parents[2] / "supabase" / "migrations" / "20261202120000_candidate_intake_v2.sql"

MOCK_OUTPUT = {
    "overall_score": 60,
    "language_score": 50,
    "education_score": 60,
    "pathway_fit_score": 70,
    "timeline_score": 60,
    "financial_score": 40,
    "documentation_score": 50,
    "summary": "s",
    "next_step_message": "n",
    "roadmap": [],
    "recommendations": [],
    "_ai_usage": None,
}

V1_PAYLOAD = {
    "name": "Ana Pérez",
    "email": "ana@example.com",
    "country": "Colombia",
    "pathway": "ausbildung",
    "german_level": "A2",
    "education_level": "high_school",
    "work_experience_years": 0,
    "timeline": "1_year",
    "consent_given": True,
}


def statuses(result) -> dict:
    return {i["code"]: i["status"] for i in result.as_dict()["items"]}


# --- precheck rules ---------------------------------------------------------


def test_precheck_under_18_stops_everything():
    r = evaluate_intake_precheck(age=17, has_school_leaving_certificate=True, german_level="B2", german_certified=True)
    assert r.verdict == "too_young"
    assert statuses(r) == {"age": "missing"}


def test_precheck_ready_when_all_met():
    r = evaluate_intake_precheck(
        age=21, has_school_leaving_certificate=True, german_level="B1", german_certified=True, trade_min_german_level="B1"
    )
    assert r.verdict == "ready"
    assert set(statuses(r).values()) == {"met"}


def test_precheck_on_track_when_german_between_pool_min_and_trade_level():
    r = evaluate_intake_precheck(
        age=21, has_school_leaving_certificate=True, german_level="A2", german_certified=True, trade_min_german_level="B1"
    )
    assert r.verdict == "on_track"
    assert statuses(r)["german_level"] == "in_progress"


def test_precheck_uncertified_german_is_on_track_not_ready():
    r = evaluate_intake_precheck(age=21, has_school_leaving_certificate=True, german_level="B1", german_certified=False)
    assert r.verdict == "on_track"
    assert statuses(r)["german_certificate"] == "unconfirmed"


def test_precheck_missing_certificate_or_german_is_not_yet():
    r = evaluate_intake_precheck(age=21, has_school_leaving_certificate=False, german_level="B1", german_certified=True)
    assert r.verdict == "not_yet"
    r = evaluate_intake_precheck(age=21, has_school_leaving_certificate=True, german_level="A1", german_certified=False)
    assert r.verdict == "not_yet"
    assert statuses(r)["german_level"] == "missing"


def test_precheck_no_german_skips_certificate_item():
    r = evaluate_intake_precheck(age=21, has_school_leaving_certificate=True, german_level="none", german_certified=None)
    assert "german_certificate" not in statuses(r)


def test_precheck_defaults_target_to_b1():
    r = evaluate_intake_precheck(age=21, has_school_leaving_certificate=True, german_level="A2", german_certified=True)
    assert r.target_german_level == "B1"


# --- trades -----------------------------------------------------------------


def test_migration_seed_matches_default_trades():
    sql = MIGRATION.read_text(encoding="utf-8")
    row_pattern = (
        r"\('([a-z0-9_]+)', '([^']+)', '([a-z_]+)', '([^']+)', '([^']+)', '([A-C][12])', "
        r"(true|false), (\d+), (true|false)"
    )
    rows = re.findall(row_pattern, sql)
    seeded = {
        r[0]: {
            "beruf": r[1],
            "trade_cluster": r[2],
            "label_en": r[3],
            "label_es": r[4],
            "min_german_level": r[5],
            "needs_driving_licence": r[6] == "true",
            "demand_rank": int(r[7]),
            "active": r[8] == "true",
        }
        for r in rows
    }
    defaults = {t["slug"]: {k: v for k, v in t.items() if k != "slug"} for t in DEFAULT_TRADES}
    assert seeded == defaults


def test_active_trades_falls_back_and_sorts_by_demand():
    class Broken:
        def table(self, _name):
            raise RuntimeError("relation public.trades does not exist")

    trades = active_trades(Broken())
    assert [t["slug"] for t in trades] == [
        t["slug"] for t in sorted((t for t in DEFAULT_TRADES if t["active"]), key=lambda t: t["demand_rank"])
    ]
    assert all(t["trade_cluster"] != "care" for t in trades), "care stays inactive by default"


def test_active_trades_prefers_database_rows():
    db = FakeDB()
    db.table("trades").insert({**DEFAULT_TRADES[0], "demand_rank": 2}).execute()
    db.table("trades").insert({**DEFAULT_TRADES[1], "demand_rank": 1}).execute()
    db.table("trades").insert({**DEFAULT_TRADES[2], "active": False}).execute()
    assert [t["slug"] for t in active_trades(db)] == ["koch", "hotelfachmann"]


# --- submission normalisation ----------------------------------------------


def test_apply_intake_v2_drops_unset_fields_for_v1_payloads():
    data = {
        "name": "x",
        "intake_version": None,
        "target_occupation": None,
        "german_certified": None,
        "region_flexibility": None,
        "driving_licence": None,
        "passport_valid": None,
        "trade_interests": [],
    }
    assert apply_intake_v2(data, None) is None
    assert set(data) == {"name", "trade_interests"}


def test_apply_intake_v2_derives_cluster_from_occupation():
    data = {"intake_version": "v2", "target_occupation": "berufskraftfahrer", "trade_interests": ["hospitality"]}
    trade = apply_intake_v2(data, None)
    assert trade["beruf"] == "Berufskraftfahrer/in"
    assert data["trade_interests"] == ["logistics"]


def test_apply_intake_v2_discards_unknown_or_inactive_occupation():
    for slug in ("astronaut", "pflegefachmann"):
        data = {"intake_version": "v2", "target_occupation": slug, "trade_interests": []}
        assert apply_intake_v2(data, None) is None
        assert "target_occupation" not in data


# --- API ----------------------------------------------------------------------


@pytest.fixture
def client():
    return TestClient(app)


def test_trades_endpoint_serves_defaults_without_database(client):
    with patch("routers.intake.get_supabase", side_effect=RuntimeError("no env")):
        resp = client.get("/api/intake/trades")
    assert resp.status_code == 200
    assert resp.json()["trades"][0]["slug"] == "hotelfachmann"


def test_precheck_endpoint_uses_trade_german_level(client):
    db = FakeDB()
    db.table("trades").insert({**DEFAULT_TRADES[0], "min_german_level": "B2"}).execute()
    with patch("routers.intake.get_supabase", return_value=db):
        resp = client.post(
            "/api/intake/precheck",
            json={
                "age": 20,
                "has_school_leaving_certificate": True,
                "german_level": "B1",
                "german_certified": True,
                "target_occupation": "hotelfachmann",
            },
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["target_german_level"] == "B2"
    assert body["verdict"] == "on_track"


def test_precheck_endpoint_rejects_personal_fields_silently(client):
    with patch("routers.intake.get_supabase", side_effect=RuntimeError):
        resp = client.post("/api/intake/precheck", json={"age": 30, "german_level": "B1", "email": "a@b.co"})
    assert resp.status_code == 200
    assert "email" not in resp.text


def _submit(client, payload, db):
    with (
        patch.object(diagnostic_router, "get_supabase", return_value=db),
        patch.object(diagnostic_router, "run_diagnostic", return_value=MOCK_OUTPUT) as agent,
        patch.object(diagnostic_router, "notify_review_pending"),
        patch.object(diagnostic_router, "run_ausbildung_matching"),
    ):
        resp = client.post("/api/diagnostic/", json=payload)
    return resp, agent


def test_v1_submission_stores_no_v2_columns(client):
    db = FakeDB()
    resp, _ = _submit(client, V1_PAYLOAD, db)
    assert resp.status_code == 200, resp.text
    student = db.rows("students")[0]
    assert not {"intake_version", "target_occupation", "german_certified", "region_flexibility", "driving_licence", "passport_valid"} & set(
        student
    )


def test_v2_submission_stores_fields_and_briefs_the_agent(client):
    db = FakeDB()
    payload = {
        **V1_PAYLOAD,
        "age": 22,
        "intake_version": "v2",
        "target_occupation": "elektroniker",
        "german_certified": True,
        "region_flexibility": "anywhere",
        "passport_valid": True,
        "has_school_leaving_certificate": True,
        "trade_interests": ["hospitality"],
    }
    resp, agent = _submit(client, payload, db)
    assert resp.status_code == 200, resp.text
    student = db.rows("students")[0]
    assert student["age"] == 22
    assert student["target_occupation"] == "elektroniker"
    assert student["trade_interests"] == ["skilled_trades"]
    assert "target_occupation_beruf" not in student, "agent-only field must not be stored"
    assert agent.call_args.args[0]["target_occupation_beruf"] == "Elektroniker/in"


def test_waitlist_accepts_email_only_from_intake_exit(client):
    db = FakeDB()
    with patch("routers.early_access.get_supabase", return_value=db):
        ok = client.post(
            "/api/early-access", json={"email": "luis@example.com", "pathway": "university", "source": "intake_exit", "country": "PE"}
        )
        no_name = client.post("/api/early-access", json={"email": "luis@example.com", "pathway": "university"})
    assert ok.status_code == 200
    assert db.rows("early_access_requests")[0]["source"] == "intake_exit"
    assert no_name.status_code == 422, "the original early-access form still requires a name"


def test_pending_result_offers_pool_choice_without_contact_data():
    from services.public_report import public_diagnostic_result

    record = {
        "id": "d1",
        "status": "pending",
        "summary": "hidden until approved",
        "students": {"name": "Ana Pérez", "email": "ana@example.com", "pathway": "ausbildung", "employer_sharing_consent": False},
    }
    out = public_diagnostic_result(record)
    assert out["students"] == {"pathway": "ausbildung"}
    assert out["employer_sharing_consent"] is False
    flat = repr(out)
    assert "ana@example.com" not in flat and "Ana" not in flat and "hidden until approved" not in flat
