"""Phase 2 acceptance tests: Auth, JWT rotation, RBAC, ownership, onboarding, and businesses."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import ROLE_ADVISOR, ROLE_SUPER_ADMIN, ROLE_VERIFIER
from app.repositories.auth_repository import AuthRepository


def _register_user(
    client: TestClient,
    *,
    email: str,
    full_name: str = "Kavita Devi",
    password: str = "SecurePass123",
) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "phone": "9876543210",
            "password": password,
            "state": "Uttar Pradesh",
            "district": "Barabanki",
            "preferred_language": "Hindi",
            "analytics_consent": True,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_register_login_and_duplicate_email(client: TestClient) -> None:
    data = _register_user(client, email="kavita@ruralbiz.in")
    assert data["user"]["role"] == "Entrepreneur"
    assert data["user"]["onboarding_completed"] is False
    assert data["access_token"]
    assert data["refresh_token"]

    # Duplicate email returns 409
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kavita Copy",
            "email": "kavita@ruralbiz.in",
            "password": "AnotherPassword1",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_EXISTS"

    # Wrong password returns 401
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "kavita@ruralbiz.in", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    # Valid login returns token pair
    ok_login = client.post(
        "/api/v1/auth/login",
        json={"email": "kavita@ruralbiz.in", "password": "SecurePass123"},
    )
    assert ok_login.status_code == 200
    assert ok_login.json()["user"]["email"] == "kavita@ruralbiz.in"


def test_refresh_token_rotation_reuse_detection_and_logout(client: TestClient) -> None:
    tokens = _register_user(client, email="ramesh@ruralbiz.in")
    refresh_1 = tokens["refresh_token"]

    # Rotate once
    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_1})
    assert rotated.status_code == 200
    refresh_2 = rotated.json()["refresh_token"]
    access_2 = rotated.json()["access_token"]
    assert refresh_2 != refresh_1

    # Reusing already rotated refresh_1 triggers family revocation -> 401
    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_1})
    assert reused.status_code == 401
    assert reused.json()["error"]["code"] == "REFRESH_REUSED"

    # Subsequent attempt with refresh_2 must also fail because entire family was revoked
    family_revoked = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_2})
    assert family_revoked.status_code == 401

    # Login again and test clean logout revocation
    fresh = client.post(
        "/api/v1/auth/login",
        json={"email": "ramesh@ruralbiz.in", "password": "SecurePass123"},
    ).json()
    logout_res = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": fresh["refresh_token"]},
        headers={"Authorization": f"Bearer {fresh['access_token']}"},
    )
    assert logout_res.status_code == 200

    after_logout = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": fresh["refresh_token"]},
    )
    assert after_logout.status_code == 401
    assert access_2


def test_me_profile_consents_and_onboarding_persistence(client: TestClient) -> None:
    tokens = _register_user(client, email="sita@ruralbiz.in")
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}

    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert len(me.json()["consents"]) == 1

    updated = client.put(
        "/api/v1/auth/me",
        json={"preferred_language": "Bengali", "district": "Nadia"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["preferred_language"] == "Bengali"

    consent = client.post(
        "/api/v1/auth/consents",
        json={"consent_type": "document_processing", "granted": True},
        headers=headers,
    )
    assert consent.status_code == 201

    onboard = client.post(
        "/api/v1/onboarding",
        json={
            "full_name": "Sita Mondal",
            "phone": "9811122233",
            "state": "West Bengal",
            "district": "Nadia",
            "preferred_language": "Bengali",
            "business_name": "Nadia Dairy & Produce",
            "business_category": "Dairy & Livestock",
            "business_type": "Self-Help Group (SHG)",
            "business_location": "Nadia District, West Bengal",
            "years_of_operation": "3-5 years",
            "initial_investment": 180000,
            "monthly_revenue": 125000,
            "monthly_expenses": 89000,
            "employees": 4,
            "goals": ["Increase revenue", "Apply for government schemes"],
        },
        headers=headers,
    )
    assert onboard.status_code == 200, onboard.text
    body = onboard.json()
    assert body["user"]["onboarding_completed"] is True
    assert body["business"]["name"] == "Nadia Dairy & Produce"
    assert body["business"]["monthly_revenue"] == 125000


def test_business_ownership_and_rbac_enforcement(client: TestClient, db_session: Session) -> None:
    user_a = _register_user(client, email="owner_a@ruralbiz.in", full_name="Owner A")
    user_b = _register_user(client, email="owner_b@ruralbiz.in", full_name="Owner B")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    created = client.post(
        "/api/v1/businesses",
        json={
            "name": "Owner A Kirana Store",
            "category": "Rural Retail",
            "location": "Lucknow, UP",
            "initial_investment": 100000,
            "monthly_revenue": 75000,
            "monthly_expenses": 52000,
            "employees": 2,
            "goals": ["Increase revenue"],
        },
        headers=headers_a,
    )
    assert created.status_code == 201
    biz_id = created.json()["id"]

    # User B cannot view, update, or delete User A's business
    assert client.get(f"/api/v1/businesses/{biz_id}", headers=headers_b).status_code == 403
    assert (
        client.patch(
            f"/api/v1/businesses/{biz_id}",
            json={"name": "Hijacked"},
            headers=headers_b,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/v1/businesses/{biz_id}", headers=headers_b).status_code == 403

    # Entrepreneur cannot access Super Admin endpoints
    assert client.get("/api/v1/admin/users", headers=headers_a).status_code == 403
    assert client.get("/api/v1/admin/audit-logs", headers=headers_a).status_code == 403

    # Promote User B to Advisor via DB repository and verify read-only access
    auth_repo = AuthRepository(db_session)
    advisor_role = auth_repo.get_role_by_name(ROLE_ADVISOR)
    db_user_b = auth_repo.get_user_by_email("owner_b@ruralbiz.in")
    assert advisor_role is not None and db_user_b is not None
    auth_repo.update_user_profile(db_user_b, role_id=advisor_role.id)

    advisor_login = client.post(
        "/api/v1/auth/login",
        json={"email": "owner_b@ruralbiz.in", "password": "SecurePass123"},
    ).json()
    advisor_headers = {"Authorization": f"Bearer {advisor_login['access_token']}"}
    assert client.get(f"/api/v1/businesses/{biz_id}", headers=advisor_headers).status_code == 200
    assert (
        client.patch(
            f"/api/v1/businesses/{biz_id}",
            json={"name": "Advisor Edit Blocked"},
            headers=advisor_headers,
        ).status_code
        == 403
    )

    # Promote a Super Admin and test role management + audit logs + Document Verifier restriction
    _register_user(client, email="admin@ruralbiz.in", full_name="Super Admin")
    admin_role = auth_repo.get_role_by_name(ROLE_SUPER_ADMIN)
    db_admin = auth_repo.get_user_by_email("admin@ruralbiz.in")
    assert admin_role is not None and db_admin is not None
    auth_repo.update_user_profile(db_admin, role_id=admin_role.id)

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@ruralbiz.in", "password": "SecurePass123"},
    ).json()
    admin_headers = {"Authorization": f"Bearer {admin_login['access_token']}"}

    users_list = client.get("/api/v1/admin/users", headers=admin_headers)
    assert users_list.status_code == 200
    assert len(users_list.json()) >= 3

    # Super Admin assigns Document Verifier role to User B
    role_patch = client.patch(
        f"/api/v1/admin/users/{db_user_b.id}/role",
        json={"role_name": ROLE_VERIFIER},
        headers=admin_headers,
    )
    assert role_patch.status_code == 200
    assert role_patch.json()["role"] == ROLE_VERIFIER

    verifier_login = client.post(
        "/api/v1/auth/login",
        json={"email": "owner_b@ruralbiz.in", "password": "SecurePass123"},
    ).json()
    verifier_headers = {"Authorization": f"Bearer {verifier_login['access_token']}"}
    assert client.get("/api/v1/businesses", headers=verifier_headers).status_code == 403

    logs = client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert logs.status_code == 200
    actions = {entry["action"] for entry in logs.json()}
    assert "USER_ROLE_CHANGED" in actions
    assert "USER_REGISTERED" in actions


def test_auth_rate_limiting_enforced(client: TestClient) -> None:
    headers = {"X-Enforce-Rate-Limit": "true"}
    for idx in range(10):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": f"nobody_{idx}@ruralbiz.in", "password": "bad"},
            headers=headers,
        )
        assert res.status_code == 401

    limited = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody_over@ruralbiz.in", "password": "bad"},
        headers=headers,
    )
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_login_account_lockout_after_repeated_failures(client: TestClient) -> None:
    _register_user(client, email="locktest@ruralbiz.in")
    for _ in range(5):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "locktest@ruralbiz.in", "password": "WrongPassword99"},
        )
        assert res.status_code == 401

    locked = client.post(
        "/api/v1/auth/login",
        json={"email": "locktest@ruralbiz.in", "password": "SecurePass123"},
    )
    assert locked.status_code == 429
    assert locked.json()["error"]["code"] == "ACCOUNT_LOCKED"
