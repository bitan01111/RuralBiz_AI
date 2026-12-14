"""Phase 3 acceptance tests: hyperlocal opportunities, business plan generator, and ownership."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import ROLE_ADVISOR, ROLE_VERIFIER
from app.repositories.auth_repository import AuthRepository


def _register(client: TestClient, email: str, full_name: str = "Entrepreneur") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "phone": "9876543210",
            "password": "Password123",
            "state": "Uttar Pradesh",
            "district": "Barabanki",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_hyperlocal_opportunity_intelligence(client: TestClient) -> None:
    user = _register(client, "opp_user@ruralbiz.in")
    headers = {"Authorization": f"Bearer {user['access_token']}"}

    res = client.post(
        "/api/v1/advisory/opportunities",
        json={
            "state": "Uttar Pradesh",
            "district": "Barabanki",
            "available_capital_inr": 200000,
            "preferred_sector": "Dairy",
            "local_resources": ["livestock", "dairy", "fodder"],
        },
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["is_synthetic_benchmark"] is True
    assert len(body["opportunities"]) >= 3
    scores = [o["fit_score"] for o in body["opportunities"]]
    assert scores == sorted(scores, reverse=True)
    assert body["opportunities"][0]["sector"] == "Dairy & Livestock"


def test_business_plan_generation_persistence_and_ownership(
    client: TestClient,
    db_session: Session,
) -> None:
    owner_a = _register(client, "plan_a@ruralbiz.in", "Owner A")
    owner_b = _register(client, "plan_b@ruralbiz.in", "Owner B")
    headers_a = {"Authorization": f"Bearer {owner_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {owner_b['access_token']}"}

    biz_a = client.post(
        "/api/v1/businesses",
        json={
            "name": "Barabanki Dairy Unit",
            "category": "Dairy & Livestock",
            "location": "Barabanki, UP",
            "initial_investment": 220000,
            "monthly_revenue": 140000,
            "monthly_expenses": 98000,
            "employees": 3,
            "goals": ["Expand chilling capacity"],
        },
        headers=headers_a,
    ).json()

    # Owner B cannot attach a plan to Owner A's business
    cross_attach = client.post(
        "/api/v1/advisory/business-plans",
        json={
            "business_id": biz_a["id"],
            "title": "Unauthorized Plan",
            "business_category": "Dairy",
            "location": "Barabanki",
            "initial_investment": 100000,
            "monthly_revenue": 80000,
            "monthly_expenses": 60000,
        },
        headers=headers_b,
    )
    assert cross_attach.status_code == 403

    # Owner A creates a persisted business plan
    created = client.post(
        "/api/v1/advisory/business-plans",
        json={
            "business_id": biz_a["id"],
            "title": "Barabanki Dairy Expansion Plan",
            "business_category": "Dairy & Livestock",
            "location": "Barabanki, UP",
            "state": "Uttar Pradesh",
            "district": "Barabanki",
            "initial_investment": 220000,
            "monthly_revenue": 140000,
            "monthly_expenses": 98000,
            "challenges": "Summer milk spoilage",
            "goals": "Install bulk cooler and increase margin",
        },
        headers=headers_a,
    )
    assert created.status_code == 201, created.text
    plan = created.json()
    assert plan["business_id"] == biz_a["id"]
    assert plan["estimated_monthly_profit"] == 42000
    assert plan["payback_months"] == 6
    assert len(plan["equipment_items"]) >= 3
    assert len(plan["expense_breakdown"]) == 4
    assert plan["is_synthetic_benchmark"] is True

    # Owner A lists saved plans
    listed_a = client.get("/api/v1/advisory/business-plans", headers=headers_a)
    assert listed_a.status_code == 200
    assert len(listed_a.json()) == 1

    # Owner B cannot read or delete Owner A's plan
    assert client.get(f"/api/v1/advisory/business-plans/{plan['id']}", headers=headers_b).status_code == 403
    assert client.delete(f"/api/v1/advisory/business-plans/{plan['id']}", headers=headers_b).status_code == 403

    # Advisor role can read but not delete
    auth_repo = AuthRepository(db_session)
    advisor_role = auth_repo.get_role_by_name(ROLE_ADVISOR)
    db_b = auth_repo.get_user_by_email("plan_b@ruralbiz.in")
    assert advisor_role is not None and db_b is not None
    auth_repo.update_user_profile(db_b, role_id=advisor_role.id)

    advisor_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "plan_b@ruralbiz.in", "password": "Password123"},
    ).json()["access_token"]
    advisor_headers = {"Authorization": f"Bearer {advisor_tok}"}
    assert client.get(f"/api/v1/advisory/business-plans/{plan['id']}", headers=advisor_headers).status_code == 200
    assert client.delete(f"/api/v1/advisory/business-plans/{plan['id']}", headers=advisor_headers).status_code == 403

    # Document Verifier cannot list business plans
    verifier_role = auth_repo.get_role_by_name(ROLE_VERIFIER)
    assert verifier_role is not None
    auth_repo.update_user_profile(db_b, role_id=verifier_role.id)
    verifier_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "plan_b@ruralbiz.in", "password": "Password123"},
    ).json()["access_token"]
    assert (
        client.get(
            "/api/v1/advisory/business-plans",
            headers={"Authorization": f"Bearer {verifier_tok}"},
        ).status_code
        == 403
    )

    # Owner A deletes their plan cleanly
    assert client.delete(f"/api/v1/advisory/business-plans/{plan['id']}", headers=headers_a).status_code == 204
    assert client.get(f"/api/v1/advisory/business-plans/{plan['id']}", headers=headers_a).status_code == 404
