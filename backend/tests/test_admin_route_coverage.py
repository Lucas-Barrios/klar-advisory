"""Every /api/admin endpoint, in every admin router, must refuse a request
without the admin token. Built from the OpenAPI schema so a new endpoint is
covered automatically."""

import os
import re
from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app


def _admin_operations():
    for path, methods in app.openapi()["paths"].items():
        if not path.startswith("/api/admin"):
            continue
        concrete = re.sub(r"\{[^}]+\}", "x", path)
        for method in methods:
            yield method.upper(), concrete


def test_every_admin_route_requires_the_token():
    operations = list(_admin_operations())
    assert len(operations) >= 30  # guards against the schema silently losing routers

    with patch.dict(os.environ, {"ADMIN_API_TOKEN": "admin-token"}):
        client = TestClient(app)
        for method, path in operations:
            response = client.request(method, path, json={})
            assert response.status_code == 401, f"{method} {path} -> {response.status_code}"
