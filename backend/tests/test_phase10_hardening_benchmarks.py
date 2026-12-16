"""Phase 10 tests: end-to-end cross-module journey, security hardening, benchmarks & performance."""

from pathlib import Path
import time

from fastapi.testclient import TestClient

from ai_engine.evaluation.benchmark_report import run_full_ml_benchmark


def test_security_headers_prometheus_metrics_and_auth_enforcement(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"
    assert health.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "X-Request-ID" in health.headers

    # Unauthenticated access to protected routes must fail cleanly with 401
    for path in (
        "/api/v1/businesses",
        "/api/v1/advisory/business-plans",
        "/api/v1/finance/transactions?business_id=00000000-0000-0000-0000-000000000001",
        "/api/v1/ml/models",
        "/api/v1/documents",
        "/api/v1/operations/dashboard",
    ):
        assert client.get(path).status_code == 401

    # Auth responses enforce no-store caching
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "missing@ruralbiz.in", "password": "Password123"},
    )
    assert bad_login.status_code == 401
    assert bad_login.headers.get("Cache-Control") == "no-store"

    # Prometheus metrics endpoint active
    metrics = client.get("/metrics")
    assert metrics.status_code == 200
    assert "ruralbiz_http_requests_total" in metrics.text


def test_full_platform_end_to_end_journey_and_latency(client: TestClient) -> None:
    # 1. Register & complete onboarding
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Meera Kumari",
            "email": "e2e_meera@ruralbiz.in",
            "phone": "9876543210",
            "password": "Password123",
            "state": "Madhya Pradesh",
            "district": "Sehore",
        },
    ).json()
    headers = {"Authorization": f"Bearer {reg['access_token']}"}

    onb = client.post(
        "/api/v1/onboarding",
        json={
            "full_name": "Meera Kumari",
            "phone": "9876543210",
            "state": "Madhya Pradesh",
            "district": "Sehore",
            "preferred_language": "Hindi",
            "business_name": "Sehore Millet & Spice Unit",
            "business_category": "Food Processing",
            "business_type": "Sole Proprietorship",
            "business_location": "Sehore, MP",
            "years_of_operation": "3-5 years",
            "initial_investment": 220000,
            "monthly_revenue": 135000,
            "monthly_expenses": 88000,
            "employees": 4,
            "goals": ["Expand distribution"],
        },
        headers=headers,
    )
    assert onb.status_code == 200, onb.text
    biz_id = onb.json()["business"]["id"]

    # 2. Generate business plan -> record transaction -> forecast + risk -> RAG query -> Digital Twin -> PDF
    plan = client.post(
        "/api/v1/advisory/business-plans",
        json={
            "business_id": biz_id,
            "title": "Sehore Millet Scale-up",
            "business_category": "Food Processing",
            "location": "Sehore, MP",
            "initial_investment": 220000,
            "monthly_revenue": 135000,
            "monthly_expenses": 88000,
        },
        headers=headers,
    )
    assert plan.status_code == 201

    tx = client.post(
        "/api/v1/finance/transactions",
        json={
            "business_id": biz_id,
            "transaction_type": "income",
            "category": "Millet Flour Sales",
            "amount": 140000,
            "payment_mode": "UPI",
        },
        headers=headers,
    )
    assert tx.status_code == 201

    tx_exp = client.post(
        "/api/v1/finance/transactions",
        json={
            "business_id": biz_id,
            "transaction_type": "expense",
            "category": "Raw Millet Stock",
            "amount": 85000,
            "payment_mode": "Bank Transfer",
        },
        headers=headers,
    )
    assert tx_exp.status_code == 201

    rag = client.post(
        "/api/v1/schemes/rag/query",
        json={"question": "Food processing subsidy schemes for SHG", "business_id": biz_id},
        headers=headers,
    )
    assert rag.status_code == 200 and len(rag.json()["citations"]) >= 1

    chat = client.post(
        "/api/v1/assistant/chat",
        json={"message": "मेरे व्यवसाय का लाभ बताएं", "business_id": biz_id, "language": "hi"},
        headers=headers,
    )
    assert chat.status_code == 200 and chat.json()["language"] == "hi"

    twin = client.post(
        "/api/v1/operations/digital-twin/simulate",
        json={"business_id": biz_id, "demand_change_pct": 25},
        headers=headers,
    )
    assert twin.status_code == 200 and twin.json()["monthly_profit_delta"] > 0

    pdf = client.get(f"/api/v1/operations/reports/business/{biz_id}/pdf", headers=headers)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF-1.4")

    # 3. Lightweight latency check across read endpoints
    t0 = time.perf_counter()
    for _ in range(5):
        assert client.get("/api/v1/meta/platform").status_code == 200
        assert client.get("/api/v1/schemes").status_code == 200
    elapsed_ms = (time.perf_counter() - t0) * 1000
    assert elapsed_ms < 2500


def test_ml_benchmark_report_all_models_and_deployment_artifacts() -> None:
    report = run_full_ml_benchmark(write_report=True)
    assert report["is_synthetic_benchmark"] is True
    assert report["model_count"] == 6
    assert report["inference_suite_ms"] < 2000

    root = Path(__file__).resolve().parents[2]
    assert (root / "docker-compose.yml").exists()
    assert (root / ".github" / "workflows" / "ci.yml").exists()
    assert (root / "infrastructure" / "nginx" / "nginx.conf").exists()
    assert (root / "ai_engine" / "model_registry" / "artifacts" / "benchmark_report.json").exists()
