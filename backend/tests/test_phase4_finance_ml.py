"""Phase 4 acceptance tests: financial ledger, anomaly detection, trainable ML models, forecasting, and risk."""

from datetime import datetime, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import ROLE_SUPER_ADMIN
from app.repositories.auth_repository import AuthRepository


def _register(client: TestClient, email: str, full_name: str = "Entrepreneur") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "phone": "9876543210",
            "password": "Password123",
            "state": "West Bengal",
            "district": "Bardhaman",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def _create_business(client: TestClient, headers: dict, name: str = "Bardhaman Dairy Collective") -> dict:
    res = client.post(
        "/api/v1/businesses",
        json={
            "name": name,
            "category": "Dairy & Livestock",
            "location": "Bardhaman, WB",
            "initial_investment": 180000,
            "monthly_revenue": 120000,
            "monthly_expenses": 82000,
            "employees": 3,
            "goals": ["Expand cold chain"],
        },
        headers=headers,
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_ml_training_rbac_and_model_registry(client: TestClient, db_session: Session) -> None:
    user = _register(client, "ml_user@ruralbiz.in", "ML User")
    headers = {"Authorization": f"Bearer {user['access_token']}"}

    # Entrepreneur cannot trigger platform model retraining
    forbidden = client.post("/api/v1/ml/train?version=v1.0.1", headers=headers)
    assert forbidden.status_code == 403

    # Promote to Super Admin and train all models
    auth_repo = AuthRepository(db_session)
    admin_role = auth_repo.get_role_by_name(ROLE_SUPER_ADMIN)
    db_user = auth_repo.get_user_by_email("ml_user@ruralbiz.in")
    assert admin_role is not None and db_user is not None
    auth_repo.update_user_profile(db_user, role_id=admin_role.id)

    admin_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "ml_user@ruralbiz.in", "password": "Password123"},
    ).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    trained = client.post("/api/v1/ml/train?version=v1.0.1", headers=admin_headers)
    assert trained.status_code == 200, trained.text
    models = trained.json()
    assert len(models) == 5

    by_name = {m["model_name"]: m for m in models}
    assert set(by_name.keys()) == {
        "business_success",
        "business_segmentation",
        "financial_forecasting",
        "risk_classification",
        "anomaly_detection",
    }
    for card in models:
        assert card["is_synthetic_training_data"] is True
        assert card["is_active"] is True
        assert len(card["comparison_results"]) >= 1
        assert "feature_names" in card and len(card["feature_names"]) >= 3

    assert "mae" in by_name["financial_forecasting"]["metrics"]
    assert "rmse" in by_name["financial_forecasting"]["metrics"]
    assert "r2" in by_name["financial_forecasting"]["metrics"]
    assert "f1_macro" in by_name["risk_classification"]["metrics"]
    assert "roc_auc_ovr" in by_name["risk_classification"]["metrics"]
    assert "silhouette_score" in by_name["business_segmentation"]["metrics"]

    listed = client.get("/api/v1/ml/models", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 5


def test_financial_ledger_transactions_anomalies_and_ownership(client: TestClient) -> None:
    owner_a = _register(client, "fin_a@ruralbiz.in", "Finance Owner A")
    owner_b = _register(client, "fin_b@ruralbiz.in", "Finance Owner B")
    headers_a = {"Authorization": f"Bearer {owner_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {owner_b['access_token']}"}

    biz_a = _create_business(client, headers_a)

    # Normal income transaction
    normal_tx = client.post(
        "/api/v1/finance/transactions",
        json={
            "business_id": biz_a["id"],
            "transaction_type": "income",
            "category": "Dairy Sales",
            "amount": 18500,
            "payment_mode": "UPI",
            "counterparty": "Block Milk Co-op",
            "description": "Weekly chilled milk dispatch",
            "occurred_at": datetime(2026, 12, 10, 10, 30, tzinfo=timezone.utc).isoformat(),
        },
        headers=headers_a,
    )
    assert normal_tx.status_code == 201, normal_tx.text
    assert normal_tx.json()["is_anomaly"] is False

    # Normal expense baseline
    base_exp = client.post(
        "/api/v1/finance/transactions",
        json={
            "business_id": biz_a["id"],
            "transaction_type": "expense",
            "category": "Fodder",
            "amount": 7500,
            "payment_mode": "Cash",
            "counterparty": "Local Mandi",
            "occurred_at": datetime(2026, 12, 11, 11, 0, tzinfo=timezone.utc).isoformat(),
        },
        headers=headers_a,
    )
    assert base_exp.status_code == 201, base_exp.text

    # Severe off-hours outlier expense -> Isolation Forest + rule hybrid must flag anomaly
    outlier_tx = client.post(
        "/api/v1/finance/transactions",
        json={
            "business_id": biz_a["id"],
            "transaction_type": "expense",
            "category": "Fodder",
            "amount": 195000,
            "payment_mode": "Bank Transfer",
            "counterparty": "Unverified Broker",
            "description": "Late-night bulk emergency purchase",
            "occurred_at": datetime(2026, 12, 12, 1, 45, tzinfo=timezone.utc).isoformat(),
        },
        headers=headers_a,
    )
    assert outlier_tx.status_code == 201, outlier_tx.text
    outlier_body = outlier_tx.json()
    assert outlier_body["is_anomaly"] is True
    assert outlier_body["anomaly_score"] is not None

    # Monthly ledger record persistence
    rec = client.post(
        "/api/v1/finance/records",
        json={
            "business_id": biz_a["id"],
            "period_month": "2026-11",
            "total_revenue": 115000,
            "total_expenses": 78000,
            "cash_balance": 64000,
            "notes": "Steady winter demand",
        },
        headers=headers_a,
    )
    assert rec.status_code == 201, rec.text
    assert rec.json()["net_profit"] == 37000

    # Summary checks
    summary = client.get(f"/api/v1/finance/summary?business_id={biz_a['id']}", headers=headers_a)
    assert summary.status_code == 200, summary.text
    sum_body = summary.json()
    assert sum_body["total_income"] == 18500
    assert sum_body["total_expenses"] == 202500
    assert sum_body["transaction_count"] == 3
    assert sum_body["anomaly_count"] >= 1
    assert len(sum_body["monthly_records"]) == 1

    # Cross-user ownership checks
    assert client.get(f"/api/v1/finance/summary?business_id={biz_a['id']}", headers=headers_b).status_code == 403
    assert client.delete(f"/api/v1/finance/transactions/{outlier_body['id']}", headers=headers_b).status_code == 403
    assert client.delete(f"/api/v1/finance/transactions/{outlier_body['id']}", headers=headers_a).status_code == 204


def test_ml_forecast_risk_and_segmentation_endpoints(client: TestClient) -> None:
    user = _register(client, "pred_user@ruralbiz.in", "Prediction Owner")
    headers = {"Authorization": f"Bearer {user['access_token']}"}
    biz = _create_business(client, headers, name="Purulia Spice Mill")

    # Deficit cashflow history should trigger a cash_shortage_alert
    forecast_res = client.post(
        "/api/v1/ml/forecast",
        json={
            "business_id": biz["id"],
            "horizon_months": 6,
            "starting_cash_balance": 20000,
            "historical_revenues": [70000, 68000, 66000],
            "historical_expenses": [95000, 98000, 102000],
        },
        headers=headers,
    )
    assert forecast_res.status_code == 200, forecast_res.text
    f_body = forecast_res.json()
    assert f_body["is_synthetic_model"] is True
    assert len(f_body["predicted_series"]) == 6
    assert f_body["cash_shortage_alert"] is True
    assert len(f_body["shortage_months"]) >= 1

    # High-stress risk prediction
    risk_res = client.post(
        "/api/v1/ml/risk",
        json={
            "business_id": biz["id"],
            "monthly_revenue": 65000,
            "monthly_expenses": 72000,
            "existing_loans": 280000,
            "outstanding_payments": 95000,
            "stability": "Low",
            "market_demand": "Weak",
            "customer_dependency": "Concentrated",
            "years_numeric": 1.2,
        },
        headers=headers,
    )
    assert risk_res.status_code == 200, risk_res.text
    r_body = risk_res.json()
    assert r_body["is_synthetic_model"] is True
    assert 0 <= r_body["overall_score"] <= 100
    assert r_body["risk_category"] in {"Low", "Moderate", "High"}
    assert len(r_body["top_drivers"]) >= 3
    assert len(r_body["early_warnings"]) >= 1
    assert len(r_body["mitigations"]) >= 3

    # Business success probability and K-Means segment
    seg_res = client.post(
        "/api/v1/ml/segment-and-success",
        json={
            "business_id": biz["id"],
            "initial_investment": 180000,
            "monthly_revenue": 125000,
            "monthly_expenses": 82000,
            "employees": 4,
            "years_numeric": 3.5,
            "digital_upi_share": 0.6,
            "seasonality_index": 1.1,
        },
        headers=headers,
    )
    assert seg_res.status_code == 200, seg_res.text
    s_body = seg_res.json()
    assert s_body["is_synthetic_model"] is True
    assert 0.0 <= s_body["success_probability"] <= 1.0
    assert len(s_body["segment_label"]) > 3
