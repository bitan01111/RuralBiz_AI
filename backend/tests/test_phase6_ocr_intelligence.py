"""Phase 6 acceptance tests: private upload, OCR/PDF extraction, NLP classifier, PII redaction & expiry alerts."""

from datetime import date, timedelta
import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont


def _register(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Sunita Devi",
            "email": email,
            "phone": "9876543210",
            "password": "Password123",
            "state": "Jharkhand",
            "district": "Ranchi",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_private_upload_ocr_pii_masking_nlp_classifier_and_alerts(client: TestClient) -> None:
    user = _register(client, "ocr_user@ruralbiz.in")
    headers = {"Authorization": f"Bearer {user['access_token']}"}

    soon = (date.today() + timedelta(days=12)).isoformat()
    sample_doc = (
        f"Government of India Food Safety FSSAI License 12345678901234 "
        f"Holder Aadhaar 4321 8765 9912 Business UDYAM-JH-04-0012345 Valid Until {soon}"
    ).encode("utf-8")

    # Reject disallowed executable extension
    bad = client.post(
        "/api/v1/documents/upload",
        files={"file": ("malware.exe", b"MZ", "application/octet-stream")},
        data={"doc_type": "Business Registration Certificate"},
        headers=headers,
    )
    assert bad.status_code == 400

    # Valid upload -> private file saved, PII redacted, NLP classified, expiry flagged, SHA-256 anchored
    uploaded = client.post(
        "/api/v1/documents/upload",
        files={"file": ("fssai_license.txt", sample_doc, "text/plain")},
        data={"doc_type": "FSSAI / Trade License"},
        headers=headers,
    )
    assert uploaded.status_code == 201, uploaded.text
    body = uploaded.json()
    doc_id = body["id"]
    meta = body["extracted_metadata"]

    assert meta["on_chain_pii_stored"] is False
    assert meta["pii_redacted"] is True
    assert "4321 8765 9912" not in meta["text_preview_masked"]
    assert "XXXX-XXXX-9912" in meta["text_preview_masked"]
    assert meta["extracted_fields"]["udyam_number"] == "UDYAM-JH-04-0012345"
    assert meta["extracted_fields"]["license_number_14d"] == "12345678901234"
    assert meta["expiry_alert"] == "expiring_soon"
    assert meta["predicted_doc_type"] in {
        "FSSAI / Trade License",
        "Business Registration Certificate",
    }
    assert body["latest_tx_hash"].startswith("0x")

    # Verify alerts endpoint catches expiring license
    alerts = client.get("/api/v1/documents/alerts/expiry", headers=headers)
    assert alerts.status_code == 200
    assert any(a["document_id"] == doc_id and a["expiry_alert"] == "expiring_soon" for a in alerts.json())

    # Analyze endpoint detects missing fields on sparse Bank Statement text
    reanalyzed = client.post(
        f"/api/v1/documents/{doc_id}/analyze",
        json={"ocr_text": "Statement of Bank Account Ranchi Branch"},
        headers=headers,
    )
    assert reanalyzed.status_code == 200
    assert len(reanalyzed.json()["extracted_metadata"]["missing_fields"]) >= 1

    # Verify private file blob was stored under backend/private_storage and clean up
    stored_glob = list((Path(__file__).resolve().parents[1] / "private_storage").rglob(f"{doc_id}.txt"))
    assert len(stored_glob) == 1
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers).status_code == 204
    stored_glob[0].unlink(missing_ok=True)


def test_real_neural_ocr_on_uploaded_png_certificate(client: TestClient) -> None:
    user = _register(client, "png_ocr@ruralbiz.in")
    headers = {"Authorization": f"Bearer {user['access_token']}"}

    img = Image.new("RGB", (760, 180), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default(size=24)
    draw.text((30, 45), "MINISTRY OF MSME UDYAM CERTIFICATE", fill=(0, 0, 0), font=font)
    draw.text((30, 95), "UDYAM-UP-12-0045123", fill=(0, 0, 0), font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG")

    res = client.post(
        "/api/v1/documents/upload",
        files={"file": ("udyam_scan.png", buf.getvalue(), "image/png")},
        data={"doc_type": "Business Registration Certificate"},
        headers=headers,
    )
    assert res.status_code == 201, res.text
    meta = res.json()["extracted_metadata"]
    assert meta["ocr_engine"] in {"rapidocr_onnxruntime", "pytesseract_ocr"}
    assert "UDYAM" in meta["text_preview_masked"].upper()

    doc_id = res.json()["id"]
    stored = list((Path(__file__).resolve().parents[1] / "private_storage").rglob(f"{doc_id}.png"))
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers).status_code == 204
    for p in stored:
        p.unlink(missing_ok=True)
