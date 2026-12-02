"""Tests for backend/services/regulatory_monitor.py (UC-07 regulatory monitoring).

Coverage:
- no change → last_checked_at updated, no regulatory_changes row inserted
- change + material=True → row inserted with correct pathway_tag
- change + material=False → row inserted flagged not material
- Claude call failure → process_all_sources doesn't crash, logs and continues
"""

import hashlib
import re
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def _strip_like_module(html: str) -> str:
    """Replicate the module's _strip_html so test hashes match exactly."""
    text = re.sub(r"<[^>]+>", " ", html)
    return " ".join(text.split())


_HTML_UNCHANGED = "<html><body>Visa requirements: submit passport and form A.</body></html>"
_HTML_CHANGED = "<html><body>Visa requirements: submit passport, form A, and police clearance by 2026-12-01.</body></html>"

_CLEAN_UNCHANGED = _strip_like_module(_HTML_UNCHANGED)
_CLEAN_CHANGED = _strip_like_module(_HTML_CHANGED)
_HASH_UNCHANGED = _sha256(_CLEAN_UNCHANGED)
_HASH_CHANGED = _sha256(_CLEAN_CHANGED)


def _make_source(
    *,
    hash_val: str | None = _HASH_UNCHANGED,
    pathway_tag: str = "student_visa",
) -> dict:
    return {
        "id": "src-uuid-1",
        "name": "BAMF Visa Rules",
        "url": "https://example.com/regs",
        "pathway_tag": pathway_tag,
        "last_content_hash": hash_val,
        "last_checked_at": "2026-01-01T00:00:00+00:00",
        "active": True,
    }


def _http_mock(html: str) -> MagicMock:
    mock = MagicMock()
    mock.text = html
    mock.raise_for_status = MagicMock()
    return mock


# ---------------------------------------------------------------------------
# Fake Supabase infrastructure
# ---------------------------------------------------------------------------


class _TableStub:
    """Chainable stub that records update/insert calls and can serve fixed data."""

    def __init__(self, name: str, updates: list, inserts: list, fixed_data=None):
        self._name = name
        self._updates = updates
        self._inserts = inserts
        self._fixed_data = fixed_data or []

    def select(self, *a, **kw):
        return self

    def update(self, data):
        self._updates.append({"table": self._name, "data": data})
        return self

    def insert(self, data):
        self._inserts.append({"table": self._name, "data": data})
        return self

    def eq(self, *a, **kw):
        return self

    def execute(self):
        return SimpleNamespace(data=self._fixed_data, count=len(self._fixed_data))


class _SupabaseStub:
    """Per-test configurable Supabase stub."""

    def __init__(self, sources=None):
        self.updates: list[dict] = []
        self.inserts: list[dict] = []
        self._sources = sources or []

    def table(self, name: str):
        data = self._sources if name == "tracked_sources" else []
        return _TableStub(name, self.updates, self.inserts, data)


# ---------------------------------------------------------------------------
# 1. No change → last_checked_at updates, no row inserted
# ---------------------------------------------------------------------------


class TestCheckSourceNoChange(unittest.TestCase):
    """When content hash is unchanged, only last_checked_at is written."""

    def test_returns_none_and_updates_only_last_checked_at(self):
        from services.regulatory_monitor import check_source

        source = _make_source(hash_val=_HASH_UNCHANGED)
        db = _SupabaseStub()

        with patch("services.regulatory_monitor.httpx.get", return_value=_http_mock(_HTML_UNCHANGED)):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                result = check_source(source)

        self.assertIsNone(result)

        # Exactly one UPDATE, only containing last_checked_at (not the hash).
        self.assertEqual(len(db.updates), 1)
        update_data = db.updates[0]["data"]
        self.assertIn("last_checked_at", update_data)
        self.assertNotIn("last_content_hash", update_data)

        # No INSERT at all (no regulatory_changes row).
        self.assertEqual(db.inserts, [])

    def test_process_all_sources_no_insert_when_unchanged(self):
        from services.regulatory_monitor import process_all_sources

        source = _make_source(hash_val=_HASH_UNCHANGED)
        db = _SupabaseStub(sources=[source])

        with patch("services.regulatory_monitor.httpx.get", return_value=_http_mock(_HTML_UNCHANGED)):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                with patch("services.regulatory_monitor._get_anthropic_client") as mock_ai:
                    results = process_all_sources()

        mock_ai.assert_not_called()
        self.assertEqual(len(results), 1)
        self.assertFalse(results[0]["changed"])
        reg_inserts = [r for r in db.inserts if r["table"] == "regulatory_changes"]
        self.assertEqual(reg_inserts, [])


# ---------------------------------------------------------------------------
# 2. Change + material=True → row inserted with correct pathway_tag
# ---------------------------------------------------------------------------


class TestProcessAllSourcesMaterialTrue(unittest.TestCase):
    """When content changes and Claude says is_material=True, row is inserted."""

    def _run(self, pathway_tag: str = "student_visa") -> tuple[list, _SupabaseStub]:
        from services.regulatory_monitor import process_all_sources

        source = _make_source(hash_val=_HASH_UNCHANGED, pathway_tag=pathway_tag)
        db = _SupabaseStub(sources=[source])

        mock_response = MagicMock()
        mock_response.content = [MagicMock(text='{"is_material": true, "summary": "New police clearance document required by Dec 2026."}')]

        mock_client = MagicMock()
        mock_client.messages.create.return_value = mock_response

        with patch("services.regulatory_monitor.httpx.get", return_value=_http_mock(_HTML_CHANGED)):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                with patch("services.regulatory_monitor._get_anthropic_client", return_value=mock_client):
                    results = process_all_sources()

        return results, db

    def test_row_inserted(self):
        _, db = self._run()
        reg_inserts = [r for r in db.inserts if r["table"] == "regulatory_changes"]
        self.assertEqual(len(reg_inserts), 1)

    def test_inserted_row_has_correct_pathway_tag(self):
        _, db = self._run(pathway_tag="student_visa")
        row = next(r["data"] for r in db.inserts if r["table"] == "regulatory_changes")
        self.assertEqual(row["pathway_tag"], "student_visa")

    def test_inserted_row_is_material_true(self):
        _, db = self._run()
        row = next(r["data"] for r in db.inserts if r["table"] == "regulatory_changes")
        self.assertTrue(row["is_material"])

    def test_inserted_row_review_status_is_pending(self):
        _, db = self._run()
        row = next(r["data"] for r in db.inserts if r["table"] == "regulatory_changes")
        self.assertEqual(row["review_status"], "pending")

    def test_result_reports_changed_and_material(self):
        results, _ = self._run()
        self.assertEqual(len(results), 1)
        self.assertTrue(results[0]["changed"])
        self.assertTrue(results[0]["is_material"])


# ---------------------------------------------------------------------------
# 3. Change + material=False → row inserted but flagged not material
# ---------------------------------------------------------------------------


class TestProcessAllSourcesMaterialFalse(unittest.TestCase):
    """When content changes but Claude says is_material=False, row is still inserted."""

    def setUp(self):
        from services.regulatory_monitor import process_all_sources

        source = _make_source(hash_val=_HASH_UNCHANGED)
        db = _SupabaseStub(sources=[source])

        mock_response = MagicMock()
        mock_response.content = [MagicMock(text='{"is_material": false, "summary": "Formatting update with no substantive change."}')]

        mock_client = MagicMock()
        mock_client.messages.create.return_value = mock_response

        with patch("services.regulatory_monitor.httpx.get", return_value=_http_mock(_HTML_CHANGED)):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                with patch("services.regulatory_monitor._get_anthropic_client", return_value=mock_client):
                    self.results = process_all_sources()

        self.db = db

    def test_row_inserted_even_when_not_material(self):
        reg_inserts = [r for r in self.db.inserts if r["table"] == "regulatory_changes"]
        self.assertEqual(len(reg_inserts), 1)

    def test_inserted_row_is_material_false(self):
        row = next(r["data"] for r in self.db.inserts if r["table"] == "regulatory_changes")
        self.assertFalse(row["is_material"])

    def test_inserted_row_review_status_is_pending(self):
        row = next(r["data"] for r in self.db.inserts if r["table"] == "regulatory_changes")
        self.assertEqual(row["review_status"], "pending")

    def test_result_reports_not_material(self):
        self.assertFalse(self.results[0]["is_material"])


# ---------------------------------------------------------------------------
# 4. Claude call failure → doesn't crash process_all_sources, logs and continues
# ---------------------------------------------------------------------------


class TestProcessAllSourcesClaudeFailure(unittest.TestCase):
    """A Claude error must not crash process_all_sources — it should log and move on."""

    def test_does_not_raise_on_classify_exception(self):
        from services.regulatory_monitor import process_all_sources

        source = _make_source(hash_val=_HASH_UNCHANGED)
        db = _SupabaseStub(sources=[source])

        mock_client = MagicMock()
        mock_client.messages.create.side_effect = RuntimeError("Anthropic API down")

        with patch("services.regulatory_monitor.httpx.get", return_value=_http_mock(_HTML_CHANGED)):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                with patch("services.regulatory_monitor._get_anthropic_client", return_value=mock_client):
                    # Must not raise.
                    results = process_all_sources()

        self.assertIsInstance(results, list)
        self.assertEqual(len(results), 1)

    def test_no_row_inserted_on_classify_failure(self):
        from services.regulatory_monitor import process_all_sources

        source = _make_source(hash_val=_HASH_UNCHANGED)
        db = _SupabaseStub(sources=[source])

        mock_client = MagicMock()
        mock_client.messages.create.side_effect = RuntimeError("Anthropic API down")

        with patch("services.regulatory_monitor.httpx.get", return_value=_http_mock(_HTML_CHANGED)):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                with patch("services.regulatory_monitor._get_anthropic_client", return_value=mock_client):
                    process_all_sources()

        reg_inserts = [r for r in db.inserts if r["table"] == "regulatory_changes"]
        self.assertEqual(reg_inserts, [])

    def test_continues_after_failing_source(self):
        """A second source is still processed even when the first throws."""
        from services.regulatory_monitor import process_all_sources

        source_fail = _make_source(hash_val=_HASH_UNCHANGED, pathway_tag="student_visa")
        source_fail["id"] = "src-1"
        source_fail["name"] = "Failing Source"

        source_ok = _make_source(hash_val=_HASH_UNCHANGED, pathway_tag="work_permit")
        source_ok["id"] = "src-2"
        source_ok["name"] = "OK Source"

        db = _SupabaseStub(sources=[source_fail, source_ok])

        call_count = 0
        original_html = _HTML_CHANGED

        def _side_effect(url, **kw):
            nonlocal call_count
            call_count += 1
            if call_count == 1:
                raise RuntimeError("HTTP timeout on source 1")
            return _http_mock(original_html)

        with patch("services.regulatory_monitor.httpx.get", side_effect=_side_effect):
            with patch("services.regulatory_monitor.get_supabase", return_value=db):
                with patch("services.regulatory_monitor._get_anthropic_client"):
                    results = process_all_sources()

        # Both sources appear in results.
        self.assertEqual(len(results), 2)
        names = [r["source"] for r in results]
        self.assertIn("Failing Source", names)
        self.assertIn("OK Source", names)


if __name__ == "__main__":
    unittest.main()
