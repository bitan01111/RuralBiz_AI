"""Phase 8 acceptance tests: Solidity contract checks, SHA-256 anchoring, Verifier RBAC & tamper detection."""

import hashlib
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import ROLE_VERIFIER
from app.repositories.auth_repository import AuthRepository


def _register(client: TestClient, email: str, full_name: str = "Entrepreneur") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "phone": "9876543210",
            "password": "Password123",
            "state": "Bihar",
            "district": "Nalanda",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_solidity_contract_exists_with_non_pii_registry_functions() -> None:
    sol_path = Path(__file__).resolve().parents[2] / "blockchain" / "contracts" / "DocumentRegistry.sol"
    assert sol_path.exists()
    source = sol_path.read_text(encoding="utf-8")
    for required_symbol in ("contract DocumentRegistry", "registerDocument", "updateVerificationStatus", "verifyHash"):
        assert required_symbol in source


def test_blockchain_document_anchoring_verifier_rbac_and_tamper_detection(
    client: TestClient,
    db_session: Session,
) -> None:
    owner = _register(client, "doc_owner@ruralbiz.in", "Rekha Devi")
    _register(client, "doc_verifier@ruralbiz.in", "District Verifier")
    outsider = _register(client, "doc_outsider@ruralbiz.in", "Outsider")

    owner_headers = {"Authorization": f"Bearer {owner['access_token']}"}
    outsider_headers = {"Authorization": f"Bearer {outsider['access_token']}"}

    sha_valid = hashlib.sha256(b"udyam-certificate-payload-no-pii").hexdigest()
    sha_tampered = hashlib.sha256(b"tampered-certificate-payload").hexdigest()

    # 1. Entrepreneur anchors SHA-256 fingerprint (no raw PII stored on-chain)
    created = client.post(
        "/api/v1/documents",
        json={
            "file_name": "Udyam_Certificate_Masked.pdf",
            "doc_type": "Business Registration Certificate",
            "file_size_bytes": 48200,
            "sha256_hash": sha_valid,
        },
        headers=owner_headers,
    )
    assert created.status_code == 201, created.text
    doc = created.json()
    doc_id = doc["id"]
    assert doc["status"] == "Pending"
    assert doc["sha256_hash"] == sha_valid
    assert doc["latest_tx_hash"].startswith("0x")
    assert doc["extracted_metadata"]["on_chain_pii_stored"] is False
    assert len(doc["anchors"]) == 1

    # 2. Entrepreneur and outsider cannot verify their own document (requires Verifier / Super Admin)
    assert (
        client.post(
            f"/api/v1/documents/{doc_id}/verify-status",
            json={"status": "Verified", "note": "Self approve"},
            headers=owner_headers,
        ).status_code
        == 403
    )
    assert client.get(f"/api/v1/documents/{doc_id}", headers=outsider_headers).status_code == 403

    # 3. Promote verifier user to Document Verifier RBAC role and approve on-chain
    auth_repo = AuthRepository(db_session)
    v_role = auth_repo.get_role_by_name(ROLE_VERIFIER)
    v_user = auth_repo.get_user_by_email("doc_verifier@ruralbiz.in")
    assert v_role is not None and v_user is not None
    auth_repo.update_user_profile(v_user, role_id=v_role.id)

    v_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "doc_verifier@ruralbiz.in", "password": "Password123"},
    ).json()["access_token"]
    v_headers = {"Authorization": f"Bearer {v_tok}"}

    verified = client.post(
        f"/api/v1/documents/{doc_id}/verify-status",
        json={"status": "Verified", "note": "Verified against MSME portal reference"},
        headers=v_headers,
    )
    assert verified.status_code == 200, verified.text
    v_body = verified.json()
    assert v_body["status"] == "Verified"
    assert len(v_body["anchors"]) == 2
    assert len(v_body["verification_logs"]) == 2

    # 4. Integrity check passes on matching hash and detects tamper on modified hash
    ok_check = client.post(
        f"/api/v1/documents/{doc_id}/check-integrity",
        json={"sha256_hash": sha_valid},
        headers=owner_headers,
    )
    assert ok_check.status_code == 200
    assert ok_check.json()["matches_registered_hash"] is True
    assert ok_check.json()["chain_integrity_valid"] is True

    bad_check = client.post(
        f"/api/v1/documents/{doc_id}/check-integrity",
        json={"sha256_hash": sha_tampered},
        headers=owner_headers,
    )
    assert bad_check.status_code == 200
    assert bad_check.json()["matches_registered_hash"] is False
    assert "TAMPER ALERT" in bad_check.json()["message"]

    # 5. Outsider cannot delete; Owner can delete cleanly
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=outsider_headers).status_code == 403
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=owner_headers).status_code == 204
