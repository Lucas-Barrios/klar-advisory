"""Tests that public payment errors never leak provider or configuration internals.

Stripe exceptions routinely carry account ids, key hints, request ids and raw
provider response bodies. Those belong in server logs, never in an HTTP body
returned to an anonymous caller (the webhook endpoint is unauthenticated).

Covers:
- create-checkout-session returns a short stable message on Stripe failure
- webhook returns a stable message when the signing secret is misconfigured
- webhook returns a stable message on signature failure and on parse failure
- verify-session returns a stable message when the session cannot be retrieved
- detailed diagnostics still reach the server logs
"""
import logging
import os
import unittest
from unittest.mock import patch

import stripe
from fastapi.testclient import TestClient

from main import app


# Sentinel fragments that must never appear in a public response body.
SECRET_FRAGMENTS = [
    "sk_test_super_secret",
    "acct_1ExposedAccount",
    "req_leakedRequestId",
    "whsec_",
    "No such customer",
    "Traceback",
]


def _assert_no_provider_internals(testcase, body_text):
    for fragment in SECRET_FRAGMENTS:
        testcase.assertNotIn(
            fragment,
            body_text,
            msg=f"public payment error leaked provider internals: {fragment!r}",
        )


class CheckoutSessionErrorDisclosureTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_stripe_failure_returns_stable_message_without_details(self):
        boom = stripe.error.InvalidRequestError(
            "No such customer: acct_1ExposedAccount (request req_leakedRequestId)",
            param="customer",
        )

        with patch("stripe.checkout.Session.create", side_effect=boom):
            resp = self.client.post(
                "/api/payments/create-checkout-session",
                json={"diagnostic_id": "diag-1", "product": "kit"},
            )

        self.assertEqual(resp.status_code, 502)
        self.assertEqual(
            resp.json()["detail"], "Payment service temporarily unavailable."
        )
        _assert_no_provider_internals(self, resp.text)

    def test_stripe_failure_is_logged_server_side(self):
        boom = stripe.error.InvalidRequestError("No such customer", param="customer")

        with patch("stripe.checkout.Session.create", side_effect=boom):
            with self.assertLogs("routers.payments", level=logging.ERROR) as logs:
                self.client.post(
                    "/api/payments/create-checkout-session",
                    json={"diagnostic_id": "diag-1", "product": "kit"},
                )

        self.assertTrue(
            any("checkout session creation failed" in line.lower() for line in logs.output),
            msg="Stripe failure must still be diagnosable from server logs",
        )

    def test_invalid_product_is_still_rejected(self):
        resp = self.client.post(
            "/api/payments/create-checkout-session",
            json={"diagnostic_id": "diag-1", "product": "not-a-product"},
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["detail"], "Invalid product")


class WebhookErrorDisclosureTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_missing_webhook_secret_does_not_reveal_configuration(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("STRIPE_WEBHOOK_SECRET", None)
            resp = self.client.post("/api/payments/webhook", content=b"{}")

        self.assertEqual(resp.status_code, 500)
        self.assertEqual(
            resp.json()["detail"], "Payment confirmation could not be processed."
        )
        self.assertNotIn("secret", resp.text.lower())
        _assert_no_provider_internals(self, resp.text)

    def test_invalid_signature_returns_stable_message(self):
        boom = stripe.SignatureVerificationError(
            "No signatures found matching the expected signature for payload",
            sig_header="t=1,v1=deadbeef",
        )

        with patch.dict(os.environ, {"STRIPE_WEBHOOK_SECRET": "whsec_test_secret"}):
            with patch("stripe.Webhook.construct_event", side_effect=boom):
                resp = self.client.post(
                    "/api/payments/webhook",
                    content=b"{}",
                    headers={"stripe-signature": "t=1,v1=deadbeef"},
                )

        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["detail"], "Invalid payment notification.")
        self.assertNotIn("signature", resp.json()["detail"].lower())
        _assert_no_provider_internals(self, resp.text)

    def test_malformed_payload_does_not_leak_parser_details(self):
        with patch.dict(os.environ, {"STRIPE_WEBHOOK_SECRET": "whsec_test_secret"}):
            with patch(
                "stripe.Webhook.construct_event",
                side_effect=ValueError("Invalid payload: whsec_ mismatch at line 1"),
            ):
                resp = self.client.post(
                    "/api/payments/webhook",
                    content=b"not-json",
                    headers={"stripe-signature": "t=1,v1=deadbeef"},
                )

        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["detail"], "Invalid payment notification.")
        _assert_no_provider_internals(self, resp.text)


class VerifySessionErrorDisclosureTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_retrieve_failure_returns_stable_message(self):
        boom = stripe.error.AuthenticationError(
            "Invalid API Key provided: sk_test_super_secret"
        )

        with patch("stripe.checkout.Session.retrieve", side_effect=boom):
            resp = self.client.get(
                "/api/payments/verify-session", params={"session_id": "cs_test_123"}
            )

        self.assertEqual(resp.status_code, 400)
        self.assertEqual(
            resp.json()["detail"], "Payment confirmation could not be processed."
        )
        _assert_no_provider_internals(self, resp.text)

    def test_unpaid_session_still_reports_locked_without_error(self):
        """Successful-path behaviour must be unchanged by error hardening."""
        class _Session:
            payment_status = "unpaid"
            metadata = {}

        with patch("stripe.checkout.Session.retrieve", return_value=_Session()):
            resp = self.client.get(
                "/api/payments/verify-session", params={"session_id": "cs_test_123"}
            )

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(
            resp.json(),
            {
                "documents_unlocked": False,
                "matches_unlocked": False,
                "diagnostic_id": None,
            },
        )


if __name__ == "__main__":
    unittest.main()
