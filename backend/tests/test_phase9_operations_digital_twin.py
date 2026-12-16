"""Phase 9 acceptance tests: Digital Twin, What-If simulator, role dashboards, notifications & PDF/CSV reports."""

import io

from fastapi.testclient import TestClient
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.security import ROLE_ADVISOR, ROLE_SUPER_ADMIN
from app.repositories.auth_repository import AuthRepository


def _register(client: TestClient, email: str, full_name: str = "Entrepreneur") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "phone": "9876543210",
            "password": "Password123",
            "state": "Odisha",
            "district": "Cuttack",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_digital_twin_what_if_reports_and_cross_user_isolation(client: TestClient) -> None:
    owner_a = _register(client, "twin_a@ruralbiz.in", "Lakshmi Sahoo")
    owner_b = _register(client, "twin_b@ruralbiz.in", "Ramesh Nayak")
    headers_a = {"Authorization": f"Bearer {owner_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {owner_b['access_token']}"}

    biz_a = client.post(
        "/api/v1/businesses",
        json={
            "name": "Cuttack Coir & Packaging",
            "category": "Food Processing",
            "location": "Cuttack, Odisha",
            "initial_investment": 200000,
            "monthly_revenue": 120000,
            "monthly_expenses": 80000,
            "employees": 4,
            "goals": ["Expand capacity"],
        },
        headers=headers_a,
    ).json()

    # What-If Digital Twin simulation with subsidy & demand boost
    sim_res = client.post(
        "/api/v1/operations/digital-twin/simulate",
        json={
            "business_id": biz_a["id"],
            "scenario_name": "Festive Packaging Expansion",
            "extra_investment_inr": 80000,
            "price_change_pct": 5,
            "expense_change_pct": 4,
            "demand_change_pct": 20,
            "subsidy_grant_inr": 25000,
            "horizon_months": 6,
        },
        headers=headers_a,
    )
    assert sim_res.status_code == 200, sim_res.text
    sim = sim_res.json()
    assert sim["is_synthetic_simulation"] is True
    assert sim["simulated_monthly_profit"] > sim["baseline_monthly_profit"]
    assert len(sim["projected_series"]) == 6
    assert "planned_vs_actual" in sim

    # Saved runs listing + cross-user isolation
    runs = client.get(f"/api/v1/operations/digital-twin/runs?business_id={biz_a['id']}", headers=headers_a)
    assert runs.status_code == 200
    assert len(runs.json()) == 1
    assert (
        client.get(
            f"/api/v1/operations/digital-twin/runs?business_id={biz_a['id']}",
            headers=headers_b,
        ).status_code
        == 403
    )

    # Record a ledger transaction and verify CSV & valid PDF export (readable via pypdf)
    client.post(
        "/api/v1/finance/transactions",
        json={
            "business_id": biz_a["id"],
            "transaction_type": "income",
            "category": "Packaging Sales",
            "amount": 15000,
            "payment_mode": "UPI",
        },
        headers=headers_a,
    )

    csv_res = client.get(f"/api/v1/operations/reports/business/{biz_a['id']}/csv", headers=headers_a)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Cuttack Coir" in csv_res.text

    pdf_res = client.get(f"/api/v1/operations/reports/business/{biz_a['id']}/pdf", headers=headers_a)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    reader = PdfReader(io.BytesIO(pdf_res.content))
    extracted = reader.pages[0].extract_text() or ""
    assert "Cuttack Coir" in extracted

    assert (
        client.get(
            f"/api/v1/operations/reports/business/{biz_a['id']}/pdf",
            headers=headers_b,
        ).status_code
        == 403
    )


def test_role_dashboards_and_persistent_notifications(
    client: TestClient,
    db_session: Session,
) -> None:
    ent = _register(client, "ops_ent@ruralbiz.in", "Ent One")
    _register(client, "ops_adv@ruralbiz.in", "Advisor User")
    ent_headers = {"Authorization": f"Bearer {ent['access_token']}"}

    # Entrepreneur dashboard + notification read workflow
    dash = client.get("/api/v1/operations/dashboard", headers=ent_headers)
    assert dash.status_code == 200
    assert dash.json()["role"] == "Entrepreneur"
    notifs = dash.json()["recent_alerts"]
    assert len(notifs) >= 1
    notif_id = notifs[0]["id"]
    assert notifs[0]["is_read"] is False

    marked = client.patch(f"/api/v1/operations/notifications/{notif_id}/read", headers=ent_headers)
    assert marked.status_code == 200
    assert marked.json()["is_read"] is True

    # Promote second user to Advisor and then Super Admin
    auth_repo = AuthRepository(db_session)
    db_adv = auth_repo.get_user_by_email("ops_adv@ruralbiz.in")
    adv_role = auth_repo.get_role_by_name(ROLE_ADVISOR)
    assert db_adv is not None and adv_role is not None
    auth_repo.update_user_profile(db_adv, role_id=adv_role.id)

    adv_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "ops_adv@ruralbiz.in", "password": "Password123"},
    ).json()["access_token"]
    adv_dash = client.get(
        "/api/v1/operations/dashboard",
        headers={"Authorization": f"Bearer {adv_tok}"},
    )
    assert adv_dash.status_code == 200
    assert adv_dash.json()["role"] == "Advisor"
    assert "assigned_businesses" in adv_dash.json()["metrics"]

    admin_role = auth_repo.get_role_by_name(ROLE_SUPER_ADMIN)
    assert admin_role is not None
    auth_repo.update_user_profile(db_adv, role_id=admin_role.id)
    admin_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "ops_adv@ruralbiz.in", "password": "Password123"},
    ).json()["access_token"]
    admin_dash = client.get(
        "/api/v1/operations/dashboard",
        headers={"Authorization": f"Bearer {admin_tok}"},
    )
    assert admin_dash.status_code == 200
    assert admin_dash.json()["role"] == "Super Admin"
    assert "total_users" in admin_dash.json()["metrics"]
