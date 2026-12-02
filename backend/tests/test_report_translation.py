"""Post-approval report translation: shape checks, caching, English fallback."""

import json
from types import SimpleNamespace

import pytest

import agents.report_translator as rt
from services import report_translations as svc

RECORD = {
    "id": "d1",
    "status": "approved",
    "summary": "You have a solid base.",
    "next_step_message": "Book a call.",
    "roadmap": [{"month": 1, "title": "Reach B1", "description": "Take a course.", "action_items": ["Enrol"]}],
    "recommendations": [{"name": "Goethe-Institut", "type": "course", "description": "Exams.", "url": "https://goethe.de"}],
    "report_translations": {},
}

SPANISH = {
    "summary": "Tienes una buena base.",
    "next_step_message": "Reserva una llamada.",
    "roadmap": [{"month": 1, "title": "Llegar a B1", "description": "Haz un curso.", "action_items": ["Inscribirte"]}],
    "recommendations": [{"name": "Goethe-Institut", "type": "course", "description": "Exámenes.", "url": "https://goethe.de"}],
}


class FakeTable:
    def __init__(self, store):
        self.store = store

    def update(self, data):
        self.store["update"] = data
        return self

    def insert(self, data):
        self.store.setdefault("inserts", []).append(data)
        return self

    def eq(self, *a):
        return self

    def execute(self):
        return SimpleNamespace(data=[])


class FakeDB:
    def __init__(self):
        self.store = {}

    def table(self, name):
        return FakeTable(self.store)


def fake_response(payload):
    return SimpleNamespace(
        content=[SimpleNamespace(text=json.dumps(payload))],
        usage=SimpleNamespace(input_tokens=10, output_tokens=20),
    )


def test_translation_is_cached_with_source_hash(monkeypatch):
    calls = []
    monkeypatch.setattr(rt.client.messages, "create", lambda **kw: calls.append(kw) or fake_response(SPANISH))
    db = FakeDB()
    out = svc.get_or_create_translation(db, dict(RECORD), "es")
    assert out["translated"] is True and out["lang"] == "es"
    assert out["summary"] == "Tienes una buena base."
    cached = db.store["update"]["report_translations"]["es"]
    assert cached["source_hash"] == rt.source_hash(RECORD)

    # Second call with the cache present: no model call.
    record = {**RECORD, "report_translations": db.store["update"]["report_translations"]}
    again = svc.get_or_create_translation(db, record, "es")
    assert again["summary"] == "Tienes una buena base."
    assert len(calls) == 1


def test_stale_cache_is_retranslated(monkeypatch):
    calls = []
    monkeypatch.setattr(rt.client.messages, "create", lambda **kw: calls.append(kw) or fake_response(SPANISH))
    record = {**RECORD, "report_translations": {"es": {"source_hash": "old", "fields": SPANISH}}}
    svc.get_or_create_translation(FakeDB(), record, "es")
    assert len(calls) == 1


@pytest.mark.parametrize(
    "broken",
    [
        {**SPANISH, "roadmap": []},  # dropped a step
        {**SPANISH, "recommendations": [{**SPANISH["recommendations"][0], "url": "https://evil.example"}]},
        {**SPANISH, "roadmap": [{**SPANISH["roadmap"][0], "month": 2}]},
        {k: v for k, v in SPANISH.items() if k != "summary"},
    ],
)
def test_changed_structure_falls_back_to_english(monkeypatch, broken):
    monkeypatch.setattr(rt.client.messages, "create", lambda **kw: fake_response(broken))
    db = FakeDB()
    out = svc.get_or_create_translation(db, dict(RECORD), "es")
    assert out["translated"] is False and out["lang"] == "en"
    assert out["summary"] == RECORD["summary"]
    assert "update" not in db.store


def test_provider_error_falls_back_to_english(monkeypatch):
    def boom(**kw):
        raise RuntimeError("provider down")

    monkeypatch.setattr(rt.client.messages, "create", boom)
    out = svc.get_or_create_translation(FakeDB(), dict(RECORD), "fr")
    assert out["translated"] is False and out["summary"] == RECORD["summary"]


def test_english_needs_no_model_call(monkeypatch):
    monkeypatch.setattr(rt.client.messages, "create", lambda **kw: pytest.fail("no call expected"))
    out = svc.get_or_create_translation(FakeDB(), dict(RECORD), "en")
    assert out["lang"] == "en" and out["translated"] is False
