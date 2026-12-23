"""Integration tests for EyeROV Equipment Tracker FastAPI backend."""

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_check(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["equipment_count"] > 0


def test_unauthenticated_write_is_rejected(client: TestClient):
    res = client.post(
        "/api/equipment",
        json={"name": "Unauthorized ROV", "type": "ROV", "status": "Available"},
    )
    assert res.status_code == 401


def test_login_crud_and_websocket_broadcast(client: TestClient):
    login_res = client.post(
        "/api/auth/login",
        json={"email": "operator@eyerov.com", "password": "eyerov123"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    with client.websocket_connect("/ws/equipment") as ws:
        connected = ws.receive_json()
        assert connected["event"] == "connected"
        _presence = ws.receive_json()

        # Create
        create_res = client.post(
            "/api/equipment",
            headers=headers,
            json={"name": "Side-Scan Sonar B", "type": "Sensor", "status": "Available"},
        )
        assert create_res.status_code == 201
        created = create_res.json()

        ws_created = ws.receive_json()
        assert ws_created["event"] == "equipment_created"
        assert ws_created["data"]["id"] == created["id"]

        # Update
        patch_res = client.patch(
            f"/api/equipment/{created['id']}",
            headers=headers,
            json={"status": "Maintenance"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] == "Maintenance"

        ws_updated = ws.receive_json()
        assert ws_updated["event"] == "equipment_updated"
        assert ws_updated["data"]["status"] == "Maintenance"

        # Delete
        del_res = client.delete(f"/api/equipment/{created['id']}", headers=headers)
        assert del_res.status_code == 200

        ws_deleted = ws.receive_json()
        assert ws_deleted["event"] == "equipment_deleted"
        assert ws_deleted["data"]["id"] == created["id"]
