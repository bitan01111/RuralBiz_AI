"""Document integrity, SHA-256 blockchain anchoring, and human verification endpoints."""

from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, Query, Request, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import ROLE_SUPER_ADMIN, ROLE_VERIFIER
from app.models.auth import User
from app.schemas.document import (
    DocumentAlertItem,
    DocumentAnalyzeRequest,
    DocumentCreateRequest,
    DocumentDetailResponse,
    DocumentVerifyDecisionRequest,
    IntegrityCheckRequest,
    IntegrityCheckResponse,
)
from app.services.blockchain_service import BlockchainDocumentService
from app.services.document_intelligence_service import DocumentIntelligenceService, MAX_UPLOAD_BYTES

router = APIRouter(prefix="/documents", tags=["Document Intelligence & Blockchain Verification"])


@router.post("", response_model=DocumentDetailResponse, status_code=status.HTTP_201_CREATED)
def register_document_hash(
    payload: DocumentCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Register a document SHA-256 fingerprint and anchor it without storing PII on-chain."""
    ip = request.client.host if request.client else ""
    return BlockchainDocumentService(db).register_document(current_user, payload, ip_address=ip)


@router.get("", response_model=List[DocumentDetailResponse])
def list_documents(
    status_filter: str = Query(default="", max_length=30),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DocumentDetailResponse]:
    """List documents (Entrepreneurs see owned records; Verifier/Super Admin see verification queue)."""
    return BlockchainDocumentService(db).list_documents(current_user, status_filter=status_filter)


@router.post("/upload", response_model=DocumentDetailResponse, status_code=status.HTTP_201_CREATED)
async def upload_and_analyze_document(
    request: Request,
    file: UploadFile = File(...),
    doc_type: str = Form(default=""),
    business_id: Optional[uuid.UUID] = Form(default=None),
    ocr_hint_text: str = Form(default=""),
    expires_at: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Private multipart upload + OCR/PDF extraction + NLP classification + SHA-256 blockchain anchor."""
    chunks: List[bytes] = []
    total_read = 0
    chunk_size = 1024 * 1024
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total_read += len(chunk)
        if total_read > MAX_UPLOAD_BYTES:
            raise AppException("FILE_TOO_LARGE", "Maximum file size is 10 MB", 413)
        chunks.append(chunk)
    raw_bytes = b"".join(chunks)
    ip = request.client.host if request.client else ""
    return DocumentIntelligenceService(db).upload_and_analyze(
        user=current_user,
        file_bytes=raw_bytes,
        filename=file.filename or "document.txt",
        doc_type=doc_type,
        business_id=business_id,
        ocr_hint_text=ocr_hint_text,
        explicit_expiry=expires_at,
        ip_address=ip,
    )


@router.get("/alerts/expiry", response_model=List[DocumentAlertItem])
def list_document_alerts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DocumentAlertItem]:
    """List documents with expiry warnings or missing required fields."""
    return DocumentIntelligenceService(db).list_alerts(current_user)


@router.post("/{doc_id}/analyze", response_model=DocumentDetailResponse)
def analyze_document_ocr(
    doc_id: uuid.UUID,
    payload: DocumentAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Re-run NLP classification, PII masking, missing-field detection, and expiry analysis."""
    return DocumentIntelligenceService(db).analyze_existing(
        user=current_user,
        doc_id=doc_id,
        ocr_text=payload.ocr_text,
        explicit_expiry=payload.expires_at,
    )


@router.get("/{doc_id}", response_model=DocumentDetailResponse)
def get_document_detail(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Inspect a document's SHA-256 fingerprint, blockchain anchors, and audit history."""
    return BlockchainDocumentService(db).get_document(current_user, doc_id)


@router.post("/{doc_id}/verify-status", response_model=DocumentDetailResponse)
def update_document_verification(
    doc_id: uuid.UUID,
    payload: DocumentVerifyDecisionRequest,
    request: Request,
    verifier: User = Depends(require_roles(ROLE_VERIFIER, ROLE_SUPER_ADMIN)),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Verifier / Super Admin endpoint to record Verified/Rejected/Revoked status on-chain."""
    ip = request.client.host if request.client else ""
    return BlockchainDocumentService(db).verify_or_reject_document(
        verifier, doc_id, payload, ip_address=ip
    )


@router.post("/{doc_id}/check-integrity", response_model=IntegrityCheckResponse)
def check_document_integrity(
    doc_id: uuid.UUID,
    payload: IntegrityCheckRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IntegrityCheckResponse:
    """Verify a SHA-256 hash against the stored fingerprint and tamper-evident anchor chain."""
    return BlockchainDocumentService(db).check_integrity(
        current_user, doc_id, payload.sha256_hash
    )


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a document record owned by the current user or Super Admin."""
    BlockchainDocumentService(db).delete_document(current_user, doc_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
