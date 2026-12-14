"""Phase 1 acceptance tests: API, DB persistence, Alembic migrations, headers, and metrics."""

import os
from pathlib import Path
import subprocess
import sys

from fastapi.testclient import TestClient


def test_root_endpoint(client: TestClient) -> None:
    response = client.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "RuralBiz AI"
    assert body["health"] == "/api/v1/health"


def test_health_liveness_and_security_headers(client: TestClient) -> None:
    response = client.get("/api/v1/health", headers={"X-Request-ID": "phase1-test-id"})
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["environment"] == "test"
    assert response.headers["X-Request-ID"] == "phase1-test-id"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"


def test_readiness_database_connected_and_redis_graceful(client: TestClient) -> None:
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ready"
    assert body["database"]["healthy"] is True
    assert body["database"]["detail"] == "sqlite"
    assert body["redis"]["healthy"] is False


def test_platform_metadata_persists_in_database(client: TestClient) -> None:
    response = client.get("/api/v1/meta/platform")
    assert response.status_code == 200
    body = response.json()
    assert body["current_phase"] >= 1
    assert len(body["modules"]) == 10
    assert body["modules"][0]["status"] in {"active", "completed"}
    assert set(body["roles"]) == {
        "Entrepreneur",
        "Advisor",
        "Document Verifier",
        "Super Admin",
    }
    keys = {item["key"]: item["value"] for item in body["database_metadata"]}
    assert int(keys["platform_phase"]) >= 1
    assert keys["schema_version"].startswith("20261214_")


def test_prometheus_metrics_exposed(client: TestClient) -> None:
    client.get("/api/v1/health")
    response = client.get("/metrics")
    assert response.status_code == 200
    assert "ruralbiz_http_requests_total" in response.text


def test_standard_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert "error" in body
    assert body["error"]["code"] == "HTTP_404"
    assert "request_id" in body["error"]


def test_alembic_upgrade_and_downgrade(tmp_path: Path) -> None:
    db_file = tmp_path / "alembic_test.db"
    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    backend_dir = Path(__file__).resolve().parents[1]

    up = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=backend_dir,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert up.returncode == 0, up.stderr

    down = subprocess.run(
        [sys.executable, "-m", "alembic", "downgrade", "base"],
        cwd=backend_dir,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert down.returncode == 0, down.stderr
