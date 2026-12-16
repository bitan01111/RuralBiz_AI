"""Private document storage, OCR/PDF extraction, NLP classification & expiry alerts service."""

import hashlib
from pathlib import Path
import sys
from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy.orm import Session

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.append(str(_REPO_ROOT))

from ai_engine.document_intelligence import (  # noqa: E402
    ALLOWED_EXTENSIONS,
    analyze_document_fields,
    classify_document_text,
    extract_text_from_bytes,
    mask_sensitive_pii,
)
from app.core.exceptions import AppException  # noqa: E402
from app.core.logging import request_id_ctx  # noqa: E402
from app.core.security import (  # noqa: E402
    ROLE_ADVISOR,
    ROLE_ENTREPRENEUR,
    ROLE_SUPER_ADMIN,
    ROLE_VERIFIER,
)
from app.models.auth import User  # noqa: E402
from app.models.document import DocumentRecord  # noqa: E402
from app.repositories.auth_repository import AuthRepository  # noqa: E402
from app.repositories.business_repository import BusinessRepository  # noqa: E402
from app.repositories.document_repository import DocumentRepository  # noqa: E402
from app.schemas.document import DocumentAlertItem, DocumentDetailResponse  # noqa: E402
from app.services.blockchain_service import BlockchainDocumentService  # noqa: E402

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
PRIVATE_STORAGE_DIR = _REPO_ROOT / "backend" / "private_storage"


class DocumentIntelligenceService:
    """Orchestrates secure private file storage, OCR/PDF extraction, NLP classification, and alerts."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = DocumentRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)
        self.chain_service = BlockchainDocumentService(db)

    def _role_name(self, user: User) -> str:
        return user.role.name if user.role else ROLE_ENTREPRENEUR

    def _write_private_blob(
        self,
        *,
        owner_id: uuid.UUID,
        doc_id: uuid.UUID,
        ext: str,
        file_bytes: bytes,
    ) -> str:
        owner_dir = PRIVATE_STORAGE_DIR / str(owner_id)
        owner_dir.mkdir(parents=True, exist_ok=True)
        safe_name = f"{doc_id}{ext}"
        target = owner_dir / safe_name
        target.write_bytes(file_bytes)
        return f"private_storage/{owner_id}/{safe_name}"

    def upload_and_analyze(
        self,
        *,
        user: User,
        file_bytes: bytes,
        filename: str,
        doc_type: str,
        business_id: Optional[uuid.UUID] = None,
        ocr_hint_text: str = "",
        explicit_expiry: Optional[str] = None,
        ip_address: str = "",
    ) -> DocumentDetailResponse:
        if not file_bytes:
            raise AppException("EMPTY_FILE", "Uploaded document file cannot be empty", 400)
        if len(file_bytes) > MAX_UPLOAD_BYTES:
            raise AppException("FILE_TOO_LARGE", "Maximum file size is 10 MB", 413)

        safe_filename = Path(filename or "document.txt").name
        ext = Path(safe_filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise AppException(
                "UNSUPPORTED_FILE_TYPE",
                f"Extension '{ext}' is not supported. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
                400,
            )

        if business_id is not None:
            biz = self.biz_repo.get_by_id(business_id)
            if biz is None:
                raise AppException("BUSINESS_NOT_FOUND", "Business not found", 404)
            if self._role_name(user) != ROLE_SUPER_ADMIN and biz.owner_id != user.id:
                raise AppException("FORBIDDEN", "Cannot attach document to another user's business", 403)

        sha256_hex = hashlib.sha256(file_bytes).hexdigest()
        extraction = extract_text_from_bytes(file_bytes, safe_filename, ocr_hint_text=ocr_hint_text)
        masked_text = str(extraction["masked_text"])
        cls_out = classify_document_text(masked_text, fallback_doc_type=doc_type)
        effective_type = doc_type.strip() or str(cls_out["predicted_doc_type"])
        fields_out = analyze_document_fields(masked_text, effective_type, explicit_expiry=explicit_expiry)

        doc = self.repo.create_document(
            owner_id=user.id,
            business_id=business_id,
            file_name=safe_filename,
            doc_type=effective_type,
            file_size_bytes=len(file_bytes),
            sha256_hash=sha256_hex,
            expires_at=fields_out["expires_at"],
        )
        storage_key = self._write_private_blob(
            owner_id=user.id, doc_id=doc.id, ext=ext, file_bytes=file_bytes
        )

        intel_meta: Dict[str, Any] = {
            "on_chain_pii_stored": False,
            "pii_redacted": bool(extraction["pii_redacted"]),
            "ocr_engine": extraction["ocr_engine"],
            "predicted_doc_type": cls_out["predicted_doc_type"],
            "classifier_confidence": cls_out["confidence"],
            "classifier_version": cls_out["model_version"],
            "is_synthetic_classifier": True,
            "extracted_fields": fields_out["extracted_fields"],
            "missing_fields": fields_out["missing_fields"],
            "expiry_alert": fields_out["expiry_alert"],
            "days_to_expiry": fields_out["days_to_expiry"],
            "text_preview_masked": masked_text[:400],
        }
        ocr_status = (
            "extracted_with_gaps"
            if fields_out["missing_fields"]
            else "extracted_complete"
        )
        self.repo.update_intelligence(
            doc,
            storage_key=storage_key,
            ocr_status=ocr_status,
            expires_at=fields_out["expires_at"],
            extracted_metadata=intel_meta,
        )

        anchor = self.chain_service._append_anchor(
            doc_id=doc.id,
            sha256_hash=sha256_hex,
            action="DOCUMENT_UPLOADED_AND_ANALYZED",
        )
        self.repo.add_verification_log(
            document_id=doc.id,
            actor_user_id=user.id,
            actor_role=self._role_name(user),
            event=f"Private upload + OCR/NLP intelligence completed ({ocr_status})",
            status_after="Pending",
            note=f"tx={anchor.tx_hash[:18]}... predicted={cls_out['predicted_doc_type']}",
        )
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="document.uploaded_ocr",
            resource_type="document",
            resource_id=str(doc.id),
            detail=f"ocr={ocr_status}; expiry_alert={fields_out['expiry_alert']}; pii_redacted={extraction['pii_redacted']}",
            ip_address=ip_address,
            request_id=request_id_ctx.get(),
        )
        refreshed = self.repo.get_by_id(doc.id)
        assert refreshed is not None
        return self.chain_service._serialize_doc(refreshed)

    def analyze_existing(
        self,
        *,
        user: User,
        doc_id: uuid.UUID,
        ocr_text: str,
        explicit_expiry: Optional[str] = None,
    ) -> DocumentDetailResponse:
        doc = self.repo.get_by_id(doc_id)
        if doc is None:
            raise AppException("DOCUMENT_NOT_FOUND", "Document not found", 404)
        role = self._role_name(user)
        if role not in {ROLE_SUPER_ADMIN, ROLE_VERIFIER, ROLE_ADVISOR} and doc.owner_id != user.id:
            raise AppException("FORBIDDEN", "You do not have access to this document", 403)

        masked_text, pii_redacted = mask_sensitive_pii(ocr_text)
        cls_out = classify_document_text(masked_text, fallback_doc_type=doc.doc_type)
        fields_out = analyze_document_fields(
            masked_text,
            doc.doc_type,
            explicit_expiry=explicit_expiry or doc.expires_at,
        )
        merged = dict(doc.extracted_metadata or {})
        merged.update(
            {
                "on_chain_pii_stored": False,
                "pii_redacted": bool(pii_redacted or merged.get("pii_redacted")),
                "predicted_doc_type": cls_out["predicted_doc_type"],
                "classifier_confidence": cls_out["confidence"],
                "classifier_version": cls_out["model_version"],
                "is_synthetic_classifier": True,
                "extracted_fields": fields_out["extracted_fields"],
                "missing_fields": fields_out["missing_fields"],
                "expiry_alert": fields_out["expiry_alert"],
                "days_to_expiry": fields_out["days_to_expiry"],
                "text_preview_masked": masked_text[:400],
            }
        )
        ocr_status = "extracted_with_gaps" if fields_out["missing_fields"] else "extracted_complete"
        updated = self.repo.update_intelligence(
            doc,
            storage_key=doc.storage_key,
            ocr_status=ocr_status,
            expires_at=fields_out["expires_at"],
            extracted_metadata=merged,
        )
        return self.chain_service._serialize_doc(updated)

    def list_alerts(self, user: User) -> List[DocumentAlertItem]:
        role = self._role_name(user)
        rows: List[DocumentRecord]
        if role in {ROLE_SUPER_ADMIN, ROLE_VERIFIER}:
            rows = self.repo.list_all()
        else:
            rows = self.repo.list_by_owner(user.id)

        alerts: List[DocumentAlertItem] = []
        for doc in rows:
            meta = doc.extracted_metadata or {}
            exp_alert = str(meta.get("expiry_alert", "none"))
            missing = list(meta.get("missing_fields", []))
            # Recompute expiry dynamically if expires_at stored on doc row
            if doc.expires_at and exp_alert == "none":
                re_fields = analyze_document_fields("", doc.doc_type, explicit_expiry=doc.expires_at)
                exp_alert = re_fields["expiry_alert"]
                days = re_fields["days_to_expiry"]
            else:
                days = meta.get("days_to_expiry")

            if exp_alert in {"expired", "expiring_soon"} or missing:
                alerts.append(
                    DocumentAlertItem(
                        document_id=doc.id,
                        file_name=doc.file_name,
                        doc_type=doc.doc_type,
                        status=doc.status,
                        expiry_alert=exp_alert,
                        expires_at=doc.expires_at,
                        days_to_expiry=days,
                        missing_fields=missing,
                    )
                )
        return alerts
