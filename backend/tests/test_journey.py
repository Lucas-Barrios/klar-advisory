"""Candidate journey: eight stops from facts, preparation tasks from the profile."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

import routers.diagnostic as diagnostic_router
from main import app
from services.journey import STOPS, build_journey, furthest_introduction_status, preparation_tasks
from services.trades import DEFAULT_TRADES
from tests.fake_db import FakeDB

ELIGIBLE = {
    "pathway": "ausbildung", "employer_sharing_consent": True, "german_level": "B1", "age": 22,
    "has_school_leaving_certificate": True, "trade_interests": ["hospitality"],
}
DRIVER = next(t for t in DEFAULT_TRADES if t["slug"] == "berufskraftfahrer")


def states(journey):
    return {s["key"]: s["state"] for s in journey["stops"]}


def task(journey_or_tasks, key):
    tasks = journey_or_tasks["preparation"] if isinstance(journey_or_tasks, dict) else journey_or_tasks
    return next((t for t in tasks if t["key"] == key), None)


# --- stops --------------------------------------------------------------------

def test_pending_review_is_current():
    j = build_journey(diagnostic_status="pending", student=ELIGIBLE)
    assert j["current_stop"] == "review" and j["detail"] == "in_review"
    assert states(j)["check"] == "done"
    assert [s for s in STOPS if states(j)[s] == "upcoming"] == list(STOPS[2:])


@pytest.mark.parametrize("student,detail", [
    ({**ELIGIBLE, "employer_sharing_consent": False}, "needs_consent"),
    ({**ELIGIBLE, "german_level": "A1"}, "needs_preparation"),
    ({**ELIGIBLE, "has_school_leaving_certificate": False}, "needs_preparation"),
    (ELIGIBLE, "matching"),
])
def test_shortlist_detail_explains_what_the_candidate_is_waiting_on(student, detail):
    j = build_journey(diagnostic_status="approved", student=student)
    assert j["current_stop"] == "shortlist"
    assert j["detail"] == detail


def test_consent_is_reported_before_other_gaps():
    j = build_journey(diagnostic_status="approved",
                      student={**ELIGIBLE, "employer_sharing_consent": False, "german_level": "none"})
    assert j["detail"] == "needs_consent"


@pytest.mark.parametrize("status,current,detail", [
    ("proposed", "shortlist", "matching"),  # internal: company has not seen it yet
    ("shared", "interview", "with_company"),
    ("interested", "interview", "company_interested"),
    ("interviewing", "interview", "interviewing"),
    ("contract_signed", "visa", None),
    ("visa_granted", "day_one", None),
    ("started", "probation", None),
])
def test_pipeline_moves_the_candidate(status, current, detail):
    j = build_journey(diagnostic_status="approved", student=ELIGIBLE, introductions=[{"status": status}])
    assert j["current_stop"] == current
    assert j["detail"] == detail
    done = [s["key"] for s in j["stops"] if s["state"] == "done"]
    assert done == list(STOPS[: STOPS.index(current)])


def test_probation_passed_finishes_the_route():
    j = build_journey(diagnostic_status="approved", student=ELIGIBLE,
                      introductions=[{"status": "probation_passed"}])
    assert j["current_stop"] is None
    assert set(states(j).values()) == {"done"}


def test_declined_or_closed_introductions_never_move_candidate_back():
    intros = [{"status": "declined"}, {"status": "interviewing"}, {"status": "closed"}]
    assert furthest_introduction_status(intros) == "interviewing"
    j = build_journey(diagnostic_status="approved", student=ELIGIBLE, introductions=[{"status": "declined"}])
    assert j["current_stop"] == "shortlist"


def test_pipeline_ignored_until_review_approved():
    j = build_journey(diagnostic_status="pending", student=ELIGIBLE, introductions=[{"status": "started"}])
    assert j["current_stop"] == "review"


# --- preparation ----------------------------------------------------------------

def test_german_task_uses_trade_level_and_course():
    b2_trade = {"min_german_level": "B2"}
    assert task(preparation_tasks({"german_level": "B1"}, b2_trade, []), "german_level")["status"] == "todo"
    t = task(preparation_tasks({"german_level": "B1", "german_course_enrolled": True}, b2_trade, []), "german_level")
    assert t == {"key": "german_level", "status": "in_progress", "manual": False, "current": "B1", "target": "B2"}
    assert task(preparation_tasks({"german_level": "B1"}, None, []), "german_level")["status"] == "done"


def test_profile_tasks_cannot_be_ticked():
    tasks = preparation_tasks({"german_level": "A2", "german_certified": False}, None,
                              ["german_level", "german_certificate"])
    assert task(tasks, "german_level")["status"] == "todo"
    assert task(tasks, "german_certificate")["status"] == "todo"


def test_manual_tasks_tick():
    tasks = preparation_tasks({"has_school_leaving_certificate": True}, None, ["certificate_translation", "documents"])
    assert task(tasks, "certificate_translation") == {"key": "certificate_translation", "status": "done", "manual": True}
    assert task(tasks, "documents")["status"] == "done"
    assert task(tasks, "first_months_costs")["status"] == "todo"


def test_missing_school_certificate_replaces_translation_task():
    tasks = preparation_tasks({"has_school_leaving_certificate": False}, None, [])
    assert task(tasks, "finish_school")["status"] == "todo"
    assert task(tasks, "certificate_translation") is None


def test_passport_is_profile_driven_when_asked_and_manual_when_not():
    assert task(preparation_tasks({"passport_valid": True}, None, []), "passport") == {
        "key": "passport", "status": "done", "manual": False}
    assert task(preparation_tasks({"passport_valid": False}, None, ["passport"]), "passport")["status"] == "todo"
    assert task(preparation_tasks({}, None, ["passport"]), "passport")["status"] == "done"


def test_driving_licence_only_for_trades_that_need_it():
    assert task(preparation_tasks({}, None, []), "driving_licence") is None
    assert task(preparation_tasks({"driving_licence": True}, DRIVER, []), "driving_licence")["status"] == "done"


# --- API ------------------------------------------------------------------------

@pytest.fixture
def client():
    return TestClient(app)


def _seed(db, *, status="approved", intro_status=None):
    student = db.table("students").insert({
        **ELIGIBLE, "name": "Ana Pérez", "email": "ana@example.com", "target_occupation": "koch",
    }).execute().data[0]
    diagnostic = db.table("diagnostics").insert({
        "student_id": student["id"], "status": status, "overall_score": 70, "completed_tasks": ["documents"],
    }).execute().data[0]
    if intro_status:
        db.table("introductions").insert({
            "student_id": student["id"], "status": intro_status, "employer_id": "emp-1",
            "position_id": "pos-1", "employer_note": "Hotel Adler, Munich",
        }).execute()
    return student, diagnostic


class JoiningDB(FakeDB):
    """FakeDB with the diagnostics -> students embed the result endpoint uses."""

    def table(self, name):
        query = super().table(name)
        if name != "diagnostics":
            return query
        db = self
        original = query.execute

        def execute():
            result = original()
            if isinstance(result.data, dict):
                student = next((s for s in db.rows("students") if s["id"] == result.data.get("student_id")), None)
                result.data = {**result.data, "students": student}
            return result

        query.execute = execute
        return query


def test_result_endpoint_serves_journey_without_employer_or_contact_data(client):
    db = JoiningDB()
    _, diagnostic = _seed(db, intro_status="interviewing")
    with patch.object(diagnostic_router, "get_supabase", return_value=db):
        resp = client.get(f"/api/diagnostic/{diagnostic['id']}/result")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["journey"]["current_stop"] == "interview"
    assert body["journey"]["detail"] == "interviewing"
    assert task(body["journey"], "documents")["status"] == "done"
    text = resp.text
    for secret in ("ana@example.com", "Hotel Adler", "emp-1", "pos-1"):
        assert secret not in text


def test_progress_saves_tickable_tasks_and_rejects_profile_tasks(client):
    from services.progress_auth import generate_progress_token, hash_progress_token

    token = generate_progress_token()
    token_hash = hash_progress_token(token)
    db = FakeDB()
    d = db.table("diagnostics").insert({"status": "approved", "progress_token_hash": token_hash}).execute().data[0]
    headers = {"Authorization": f"Bearer {token}"}
    with patch.object(diagnostic_router, "get_supabase", return_value=db):
        ok = client.patch(f"/api/diagnostic/{d['id']}/progress", headers=headers,
                          json={"completed_tasks": ["documents", "documents", "passport"]})
        bad = client.patch(f"/api/diagnostic/{d['id']}/progress", headers=headers,
                           json={"completed_tasks": ["german_level"]})
        empty = client.patch(f"/api/diagnostic/{d['id']}/progress", headers=headers, json={})
    assert ok.status_code == 200, ok.text
    assert db.rows("diagnostics")[0]["completed_tasks"] == ["documents", "passport"]
    assert "completed_steps" not in ok.json(), "month steps untouched when only tasks are sent"
    assert bad.status_code == 422
    assert empty.status_code == 422
