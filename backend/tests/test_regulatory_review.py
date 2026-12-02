"""Tests for the regulatory review queue (UC-07).

Scenarios covered:
- approve with 0 matching diagnostics → change approved, 0 alerts_sent rows, no crash
- approve with 2 matching diagnostics → 2 emails attempted, 2 alerts_sent rows
- reject → review_status='rejected', 0 emails, 0 alerts_sent rows
- one Resend call fails, second succeeds → both attempted, only 1 alerts_sent row, no crash
- unauthenticated request → 401 (no token) / 403 (wrong token)
"""

import os
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch


# ---------------------------------------------------------------------------
# Fake Supabase infrastructure
# ---------------------------------------------------------------------------


class _FakeQuery:
    """Chainable stub that records inserts/updates and returns configured data."""

    def __init__(self, store, table_name, select_data=None):
        self._store = store
        self._table_name = table_name
        self._select_data = select_data or []
        self._action = "select"
        self._payload = None
        self._is_single = False

    def select(self, *a, **kw):
        return self

    def insert(self, payload):
        self._action = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._action = "update"
        self._payload = payload
        return self

    def eq(self, *a, **kw):
        return self

    def order(self, *a, **kw):
        return self

    def single(self):
        self._is_single = True
        return self

    def execute(self):
        if self._action == "insert":
            self._store.inserts.setdefault(self._table_name, []).append(self._payload)
            return SimpleNamespace(data=[self._payload], count=1)
        if self._action == "update":
            self._store.updates.setdefault(self._table_name, []).append(self._payload)
            return SimpleNamespace(data=[self._payload], count=1)
        # select
        if self._is_single:
            data = self._select_data[0] if self._select_data else None
            return SimpleNamespace(data=data, count=1 if data else 0)
        return SimpleNamespace(data=self._select_data, count=len(self._select_data))


class _FakeSupabase:
    def __init__(self, *, regulatory_change=None, diagnostics=None):
        self._regulatory_change = regulatory_change
        self._diagnostics = diagnostics or []
        self.inserts: dict = {}
        self.updates: dict = {}

    def table(self, name: str):
        if name == "regulatory_changes":
            data = [self._regulatory_change] if self._regulatory_change else []
            return _FakeQuery(self, name, data)
        if name == "diagnostics":
            return _FakeQuery(self, name, self._diagnostics)
        return _FakeQuery(self, name, [])


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------


def _change(pathway_tag="student_visa"):
    return {
        "id": "change-1",
        "pathway_tag": pathway_tag,
        "summary": "New document required by 2027-01-01.",
        "review_status": "pending",
    }


def _diagnostic(diag_id, email, pathway="student_visa"):
    return {
        "id": diag_id,
        "students": {"email": email, "name": "Test User", "pathway": pathway},
    }


def _ok_resend_resp():
    mock = MagicMock()
    mock.status_code = 200
    return mock


def _fail_resend_resp():
    mock = MagicMock()
    mock.status_code = 422
    mock.text = "Unprocessable entity"
    return mock


# ---------------------------------------------------------------------------
# 1. Approve with 0 matching diagnostics
# ---------------------------------------------------------------------------


class TestApproveZeroDiagnostics(unittest.TestCase):
    """Approve with 0 matching diagnostics → change approved, 0 alerts_sent rows, no crash."""

    def test_approve_no_diagnostics(self):
        import routers.regulatory as reg_router

        db = _FakeSupabase(regulatory_change=_change(), diagnostics=[])

        with patch.object(reg_router, "get_supabase", return_value=db):
            with patch.dict(os.environ, {"RESEND_API_KEY": "test-key"}):
                with patch("routers.regulatory.httpx.post") as mock_post:
                    body = reg_router.RegulatoryReviewAction(action="approve")
                    result = reg_router.review_regulatory_change("change-1", body)

        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["action"], "approved")

        # Change must be marked approved
        updates = db.updates.get("regulatory_changes", [])
        self.assertEqual(len(updates), 1)
        self.assertEqual(updates[0]["review_status"], "approved")

        # No Resend call, no alerts_sent rows
        mock_post.assert_not_called()
        self.assertEqual(db.inserts.get("alerts_sent", []), [])


# ---------------------------------------------------------------------------
# 2. Approve with 2 matching diagnostics
# ---------------------------------------------------------------------------


class TestApproveTwoDiagnostics(unittest.TestCase):
    """Approve with 2 matching diagnostics → 2 emails attempted, 2 alerts_sent rows."""

    def test_approve_two_diagnostics(self):
        import routers.regulatory as reg_router

        diagnostics = [
            _diagnostic("diag-1", "alice@example.com"),
            _diagnostic("diag-2", "bob@example.com"),
        ]
        db = _FakeSupabase(regulatory_change=_change(), diagnostics=diagnostics)

        with patch.object(reg_router, "get_supabase", return_value=db):
            with patch.dict(os.environ, {"RESEND_API_KEY": "test-key"}):
                with patch("routers.regulatory.httpx.post", return_value=_ok_resend_resp()) as mock_post:
                    body = reg_router.RegulatoryReviewAction(action="approve")
                    result = reg_router.review_regulatory_change("change-1", body)

        self.assertEqual(result["action"], "approved")

        # 2 Resend calls
        self.assertEqual(mock_post.call_count, 2)

        # 2 alerts_sent rows
        alerts = db.inserts.get("alerts_sent", [])
        self.assertEqual(len(alerts), 2)

        # Each row has the required fields
        for row in alerts:
            self.assertEqual(row["change_id"], "change-1")
            self.assertIn(row["diagnostic_id"], ("diag-1", "diag-2"))
            self.assertIn("sent_at", row)
            self.assertIn("request_id", row)

    def test_summary_is_sent_not_diff_text(self):
        """Email body must contain the summary field, not diff_text."""
        import routers.regulatory as reg_router

        diagnostics = [_diagnostic("diag-1", "alice@example.com")]
        db = _FakeSupabase(regulatory_change=_change(), diagnostics=diagnostics)

        with patch.object(reg_router, "get_supabase", return_value=db):
            with patch.dict(os.environ, {"RESEND_API_KEY": "test-key"}):
                with patch("routers.regulatory.httpx.post", return_value=_ok_resend_resp()) as mock_post:
                    body = reg_router.RegulatoryReviewAction(action="approve")
                    reg_router.review_regulatory_change("change-1", body)

        call_json = mock_post.call_args[1]["json"]
        self.assertIn("New document required by 2027-01-01.", call_json["html"])


# ---------------------------------------------------------------------------
# 3. Reject
# ---------------------------------------------------------------------------


class TestReject(unittest.TestCase):
    """Reject → review_status='rejected', 0 emails, 0 alerts_sent rows."""

    def test_reject_sets_status_and_sends_nothing(self):
        import routers.regulatory as reg_router

        diagnostics = [_diagnostic("diag-3", "carol@example.com")]
        db = _FakeSupabase(regulatory_change=_change(), diagnostics=diagnostics)

        with patch.object(reg_router, "get_supabase", return_value=db):
            with patch("routers.regulatory.httpx.post") as mock_post:
                body = reg_router.RegulatoryReviewAction(action="reject")
                result = reg_router.review_regulatory_change("change-1", body)

        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["action"], "rejected")

        # Change updated to rejected
        updates = db.updates.get("regulatory_changes", [])
        self.assertEqual(len(updates), 1)
        self.assertEqual(updates[0]["review_status"], "rejected")

        # No email sent, no alerts_sent rows
        mock_post.assert_not_called()
        self.assertEqual(db.inserts.get("alerts_sent", []), [])


# ---------------------------------------------------------------------------
# 4. One Resend call fails, second succeeds
# ---------------------------------------------------------------------------


class TestPartialResendFailure(unittest.TestCase):
    """One Resend call fails, second succeeds → both attempted, only 1 logged, no crash."""

    def test_partial_failure_logs_only_successful_send(self):
        import routers.regulatory as reg_router

        diagnostics = [
            _diagnostic("diag-4", "dana@example.com"),
            _diagnostic("diag-5", "eve@example.com"),
        ]
        db = _FakeSupabase(regulatory_change=_change(), diagnostics=diagnostics)

        with patch.object(reg_router, "get_supabase", return_value=db):
            with patch.dict(os.environ, {"RESEND_API_KEY": "test-key"}):
                with patch(
                    "routers.regulatory.httpx.post",
                    side_effect=[_fail_resend_resp(), _ok_resend_resp()],
                ) as mock_post:
                    body = reg_router.RegulatoryReviewAction(action="approve")
                    result = reg_router.review_regulatory_change("change-1", body)

        # Both sends were attempted
        self.assertEqual(mock_post.call_count, 2)

        # Only the successful send has an alerts_sent row
        alerts = db.inserts.get("alerts_sent", [])
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]["diagnostic_id"], "diag-5")

        # Endpoint did not crash
        self.assertEqual(result["status"], "ok")

    def test_resend_exception_does_not_crash_endpoint(self):
        """An httpx exception on one send must not abort the loop or crash the endpoint."""
        import routers.regulatory as reg_router

        diagnostics = [
            _diagnostic("diag-6", "frank@example.com"),
            _diagnostic("diag-7", "grace@example.com"),
        ]
        db = _FakeSupabase(regulatory_change=_change(), diagnostics=diagnostics)

        with patch.object(reg_router, "get_supabase", return_value=db):
            with patch.dict(os.environ, {"RESEND_API_KEY": "test-key"}):
                with patch(
                    "routers.regulatory.httpx.post",
                    side_effect=[RuntimeError("network timeout"), _ok_resend_resp()],
                ) as mock_post:
                    body = reg_router.RegulatoryReviewAction(action="approve")
                    result = reg_router.review_regulatory_change("change-1", body)

        self.assertEqual(mock_post.call_count, 2)
        alerts = db.inserts.get("alerts_sent", [])
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]["diagnostic_id"], "diag-7")
        self.assertEqual(result["status"], "ok")


# ---------------------------------------------------------------------------
# 5. Unauthenticated requests
# ---------------------------------------------------------------------------


class TestUnauthenticated(unittest.TestCase):
    """Missing or wrong token must match the 401/403 admin.py already returns."""

    def setUp(self):
        self.env_patch = patch.dict(os.environ, {"ADMIN_API_TOKEN": "secret-admin-token"})
        self.env_patch.start()
        from fastapi.testclient import TestClient
        from main import app

        self.client = TestClient(app)

    def tearDown(self):
        self.env_patch.stop()

    def test_missing_token_returns_401(self):
        resp = self.client.get("/api/admin/regulatory/pending")
        self.assertEqual(resp.status_code, 401)

    def test_wrong_token_returns_403(self):
        resp = self.client.get(
            "/api/admin/regulatory/pending",
            headers={"Authorization": "Bearer wrong-token"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_missing_token_on_review_returns_401(self):
        resp = self.client.post(
            "/api/admin/regulatory/change-1/review",
            json={"action": "approve"},
        )
        self.assertEqual(resp.status_code, 401)

    def test_wrong_token_on_review_returns_403(self):
        resp = self.client.post(
            "/api/admin/regulatory/change-1/review",
            json={"action": "approve"},
            headers={"Authorization": "Bearer wrong-token"},
        )
        self.assertEqual(resp.status_code, 403)


# ---------------------------------------------------------------------------
# 6. POST /regulatory/check-now
# ---------------------------------------------------------------------------


class TestCheckNow(unittest.TestCase):
    """POST /admin/regulatory/check-now endpoint."""

    def setUp(self):
        self.env_patch = patch.dict(os.environ, {"ADMIN_API_TOKEN": "secret-admin-token"})
        self.env_patch.start()
        from fastapi.testclient import TestClient
        from main import app

        self.client = TestClient(app)

    def tearDown(self):
        self.env_patch.stop()

    def test_happy_path_counts(self):
        """Counts are derived correctly from process_all_sources return value."""
        fake_results = [
            {"source": "visa-page", "changed": True, "is_material": True},
            {"source": "work-permit", "changed": False, "is_material": None},
            {"source": "bad-source", "changed": False, "is_material": None, "error": "timeout"},
        ]
        with patch("routers.regulatory.process_all_sources", return_value=fake_results):
            resp = self.client.post(
                "/api/admin/regulatory/check-now",
                headers={"Authorization": "Bearer secret-admin-token"},
            )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["sources_checked"], 3)
        self.assertEqual(data["changes_detected"], 1)
        self.assertEqual(data["errors"], 1)

    def test_process_all_sources_raises_returns_500_and_logs(self):
        """process_all_sources exception → 500 with generic message, error logged."""
        with patch("routers.regulatory.process_all_sources", side_effect=RuntimeError("boom")):
            with self.assertLogs("routers.regulatory", level="ERROR"):
                resp = self.client.post(
                    "/api/admin/regulatory/check-now",
                    headers={"Authorization": "Bearer secret-admin-token"},
                )
        self.assertEqual(resp.status_code, 500)
        self.assertNotIn("boom", resp.text)

    def test_missing_token_returns_401(self):
        resp = self.client.post("/api/admin/regulatory/check-now")
        self.assertEqual(resp.status_code, 401)

    def test_wrong_token_returns_403(self):
        resp = self.client.post(
            "/api/admin/regulatory/check-now",
            headers={"Authorization": "Bearer wrong-token"},
        )
        self.assertEqual(resp.status_code, 403)


if __name__ == "__main__":
    unittest.main()
