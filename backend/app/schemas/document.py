"""Pydantic v2 schemas for document integrity, SHA-256 anchoring, and verification workflows."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field


class DocumentCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: Optional[uuid.UUID] = None
    file_name: str = Field(min_length=2, max_length=220)
    doc_type: str = Field(min_length=2, max_length=100)
    file_size_bytes: int = Field(ge=1, le=25_000_000)
    sha256_hash: str = Field(pattern=r"^[a-fA-F0-9]{64}$")
    expires_at: Optional[str] = Field(default=None, max_length=30)


class DocumentVerifyDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["Verified", "Rejected", "Revoked"]
    note: str = Field(default="", max_length=400)


class IntegrityCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sha256_hash: str = Field(pattern=r"^[a-fA-F0-9]{64}$")


class VerificationLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    actor_role: str
    event: str
    status_after: str
    note: str
    created_at: datetime


class BlockchainAnchorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    block_index: int
    sha256_hash: str
    action: str
    prev_anchor_hash: str
    tx_hash: str
    network: str
    contract_address: str
    created_at: datetime


class DocumentDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    business_id: Optional[uuid.UUID]
    file_name: str
    doc_type: str
    file_size_bytes: int
    sha256_hash: str
    status: str
    ocr_status: str
    expires_at: Optional[str]
    extracted_metadata: Dict[str, Any]
    latest_tx_hash: str = ""
    network: str = ""
    contract_address: str = ""
    integrity_policy: str = (
        "SHA-256 fingerprint proves integrity only; authoritative authenticity requires Document Verifier review."
    )
    created_at: datetime
    updated_at: datetime
    verification_logs: List[VerificationLogResponse] = Field(default_factory=list)
    anchors: List[BlockchainAnchorResponse] = Field(default_factory=list)


class IntegrityCheckResponse(BaseModel):
    document_id: uuid.UUID
    matches_registered_hash: bool
    chain_integrity_valid: bool
    registered_hash: str
    provided_hash: str
    verification_status: str
    anchor_count: int
    message: str


class DocumentAnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ocr_text: str = Field(default="", max_length=20000)
    expires_at: Optional[str] = Field(default=None, max_length=30)


class DocumentAlertItem(BaseModel):
    document_id: uuid.UUID
    file_name: str
    doc_type: str
    status: str
    expiry_alert: str
    expires_at: Optional[str]
    days_to_expiry: Optional[int]
    missing_fields: List[str] = Field(default_factory=list)
