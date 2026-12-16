"""Repository for documents, verification audit history, and tamper-evident anchors."""

from typing import List, Optional
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.document import BlockchainAnchor, DocumentRecord, VerificationLog


class DocumentRepository:
    """Data-access layer for Phase 8 documents & blockchain anchors."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, doc_id: uuid.UUID) -> Optional[DocumentRecord]:
        return self.db.scalar(
            select(DocumentRecord)
            .where(DocumentRecord.id == doc_id)
            .options(
                selectinload(DocumentRecord.verification_logs),
                selectinload(DocumentRecord.anchors),
            )
        )

    def list_by_owner(self, owner_id: uuid.UUID) -> List[DocumentRecord]:
        stmt = (
            select(DocumentRecord)
            .where(DocumentRecord.owner_id == owner_id)
            .options(
                selectinload(DocumentRecord.verification_logs),
                selectinload(DocumentRecord.anchors),
            )
            .order_by(DocumentRecord.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all(self, status_filter: str = "") -> List[DocumentRecord]:
        stmt = select(DocumentRecord).options(
            selectinload(DocumentRecord.verification_logs),
            selectinload(DocumentRecord.anchors),
        )
        if status_filter:
            stmt = stmt.where(DocumentRecord.status == status_filter)
        stmt = stmt.order_by(DocumentRecord.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def get_latest_anchor(self) -> Optional[BlockchainAnchor]:
        return self.db.scalar(
            select(BlockchainAnchor).order_by(BlockchainAnchor.block_index.desc()).limit(1)
        )

    def next_block_index(self) -> int:
        max_idx = self.db.scalar(select(func.max(BlockchainAnchor.block_index)))
        return int(max_idx or 0) + 1

    def create_document(
        self,
        *,
        owner_id: uuid.UUID,
        business_id: Optional[uuid.UUID],
        file_name: str,
        doc_type: str,
        file_size_bytes: int,
        sha256_hash: str,
        expires_at: Optional[str],
    ) -> DocumentRecord:
        doc = DocumentRecord(
            owner_id=owner_id,
            business_id=business_id,
            file_name=file_name,
            doc_type=doc_type,
            file_size_bytes=file_size_bytes,
            sha256_hash=sha256_hash.lower(),
            storage_key=f"fingerprint-only://{sha256_hash.lower()[:16]}",
            status="Pending",
            ocr_status="pending_ocr",
            expires_at=expires_at,
            extracted_metadata={"on_chain_pii_stored": False},
        )
        self.db.add(doc)
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def add_verification_log(
        self,
        *,
        document_id: uuid.UUID,
        actor_user_id: Optional[uuid.UUID],
        actor_role: str,
        event: str,
        status_after: str,
        note: str = "",
    ) -> VerificationLog:
        entry = VerificationLog(
            document_id=document_id,
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            event=event,
            status_after=status_after,
            note=note,
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def add_anchor(
        self,
        *,
        document_id: uuid.UUID,
        block_index: int,
        sha256_hash: str,
        action: str,
        prev_anchor_hash: str,
        tx_hash: str,
        network: str,
        contract_address: str,
    ) -> BlockchainAnchor:
        anchor = BlockchainAnchor(
            document_id=document_id,
            block_index=block_index,
            sha256_hash=sha256_hash,
            action=action,
            prev_anchor_hash=prev_anchor_hash,
            tx_hash=tx_hash,
            network=network,
            contract_address=contract_address,
        )
        self.db.add(anchor)
        self.db.commit()
        self.db.refresh(anchor)
        return anchor

    def update_status(self, doc: DocumentRecord, new_status: str) -> DocumentRecord:
        doc.status = new_status
        self.db.commit()
        loaded = self.get_by_id(doc.id)
        assert loaded is not None
        return loaded

    def update_intelligence(
        self,
        doc: DocumentRecord,
        *,
        storage_key: str,
        ocr_status: str,
        expires_at: Optional[str],
        extracted_metadata: dict,
    ) -> DocumentRecord:
        doc.storage_key = storage_key
        doc.ocr_status = ocr_status
        if expires_at:
            doc.expires_at = expires_at
        doc.extracted_metadata = extracted_metadata
        self.db.commit()
        loaded = self.get_by_id(doc.id)
        assert loaded is not None
        return loaded

    def delete_document(self, doc: DocumentRecord) -> None:
        self.db.delete(doc)
        self.db.commit()
