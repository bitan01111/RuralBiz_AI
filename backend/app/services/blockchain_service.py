"""Blockchain document integrity service using hash-chained DocumentRegistry anchors."""

import hashlib
import json
import os
from pathlib import Path
from typing import List, Optional, Tuple
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.logging import request_id_ctx
from app.core.security import (
    ROLE_ADVISOR,
    ROLE_ENTREPRENEUR,
    ROLE_SUPER_ADMIN,
    ROLE_VERIFIER,
)
from app.models.auth import User
from app.models.document import BlockchainAnchor, DocumentRecord
from app.repositories.auth_repository import AuthRepository
from app.repositories.business_repository import BusinessRepository
from app.repositories.document_repository import DocumentRepository
from app.schemas.document import (
    DocumentCreateRequest,
    DocumentDetailResponse,
    DocumentVerifyDecisionRequest,
    IntegrityCheckResponse,
)

DEFAULT_NETWORK = "RuralBiz-Local-Ethereum (DocumentRegistry v1)"
EVM_NETWORK_NAME = "Hardhat Local EVM (localhost:8545)"
_REPO_ROOT = Path(__file__).resolve().parents[3]
_ABI_PATH = (
    _REPO_ROOT
    / "blockchain"
    / "artifacts"
    / "contracts"
    / "DocumentRegistry.sol"
    / "DocumentRegistry.json"
)
_DEPLOY_ADDR_PATH = _REPO_ROOT / "blockchain" / "deployed-address.json"
ETH_RPC_URL = os.getenv("ETH_RPC_URL", "http://127.0.0.1:8545")
DEFAULT_CONTRACT_ADDRESS = os.getenv(
    "DOCUMENT_REGISTRY_ADDRESS",
    "0x5FbDB2315678afecb367f032d93F642f64180aa3",
)


def _get_evm_contract() -> Optional[Tuple[object, object, str]]:
    """Connect to deployed DocumentRegistry.sol on local EVM node via web3 when available."""
    try:
        from web3 import Web3

        if not _ABI_PATH.exists():
            return None
        abi = json.loads(_ABI_PATH.read_text(encoding="utf-8")).get("abi", [])
        addr = DEFAULT_CONTRACT_ADDRESS
        if _DEPLOY_ADDR_PATH.exists():
            addr = json.loads(_DEPLOY_ADDR_PATH.read_text(encoding="utf-8")).get("address", addr)
        w3 = Web3(Web3.HTTPProvider(ETH_RPC_URL, request_kwargs={"timeout": 2}))
        if not w3.is_connected():
            return None
        contract = w3.eth.contract(address=Web3.to_checksum_address(addr), abi=abi)
        return w3, contract, addr
    except Exception:
        return None


def _compute_chain_tx_hash(
    *,
    block_index: int,
    prev_anchor_hash: str,
    sha256_hash: str,
    action: str,
    document_id: str,
) -> str:
    payload = f"{block_index}|{prev_anchor_hash}|{sha256_hash}|{action}|{document_id}".encode("utf-8")
    return "0x" + hashlib.sha256(payload).hexdigest()


class BlockchainDocumentService:
    """Manages privacy-first SHA-256 document registration, verification & tamper checks."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = DocumentRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)

    def _role_name(self, user: User) -> str:
        return user.role.name if user.role else ROLE_ENTREPRENEUR

    def _verify_read_access(self, user: User, doc: DocumentRecord) -> None:
        role = self._role_name(user)
        if role in {ROLE_SUPER_ADMIN, ROLE_VERIFIER, ROLE_ADVISOR}:
            return
        if doc.owner_id == user.id:
            return
        raise AppException("FORBIDDEN", "You do not have access to this document", 403)

    def _serialize_doc(self, doc: DocumentRecord) -> DocumentDetailResponse:
        latest_anchor: Optional[BlockchainAnchor] = doc.anchors[-1] if doc.anchors else None
        return DocumentDetailResponse(
            id=doc.id,
            owner_id=doc.owner_id,
            business_id=doc.business_id,
            file_name=doc.file_name,
            doc_type=doc.doc_type,
            file_size_bytes=doc.file_size_bytes,
            sha256_hash=doc.sha256_hash,
            status=doc.status,
            ocr_status=doc.ocr_status,
            expires_at=doc.expires_at,
            extracted_metadata=doc.extracted_metadata or {},
            latest_tx_hash=latest_anchor.tx_hash if latest_anchor else "",
            network=latest_anchor.network if latest_anchor else DEFAULT_NETWORK,
            contract_address=latest_anchor.contract_address if latest_anchor else DEFAULT_CONTRACT_ADDRESS,
            created_at=doc.created_at,
            updated_at=doc.updated_at,
            verification_logs=doc.verification_logs,
            anchors=doc.anchors,
        )

    def _append_anchor(
        self,
        *,
        doc_id: uuid.UUID,
        sha256_hash: str,
        action: str,
        doc_type: str = "Business Document",
        review_note: str = "",
    ) -> BlockchainAnchor:
        latest = self.repo.get_latest_anchor()
        prev_hash = latest.tx_hash[2:] if latest and latest.tx_hash.startswith("0x") else ("0" * 64)
        idx = self.repo.next_block_index()

        network_label = DEFAULT_NETWORK
        contract_addr = DEFAULT_CONTRACT_ADDRESS
        tx_hash = ""

        # Execute real Solidity smart-contract transaction when EVM node + Web3 are active
        evm = _get_evm_contract()
        if evm is not None:
            try:
                w3, contract, addr = evm
                acct = w3.eth.accounts[0]
                hash_bytes32 = bytes.fromhex(sha256_hash.lower())
                if action in {"DOCUMENT_REGISTERED", "DOCUMENT_UPLOADED_AND_ANALYZED"}:
                    exists_tuple = contract.functions.verifyHash(hash_bytes32).call()
                    if not exists_tuple[0]:
                        tx = contract.functions.registerDocument(hash_bytes32, doc_type).transact(
                            {"from": acct}
                        )
                        receipt = w3.eth.wait_for_transaction_receipt(tx)
                        tx_hash = "0x" + receipt["transactionHash"].hex().lstrip("0x")
                elif action in {"DOCUMENT_VERIFIED", "DOCUMENT_REJECTED", "DOCUMENT_REVOKED"}:
                    status_code = 2 if action == "DOCUMENT_VERIFIED" else (3 if action == "DOCUMENT_REJECTED" else 4)
                    exists_tuple = contract.functions.verifyHash(hash_bytes32).call()
                    if not exists_tuple[0]:
                        tx_reg = contract.functions.registerDocument(hash_bytes32, doc_type).transact({"from": acct})
                        w3.eth.wait_for_transaction_receipt(tx_reg)
                    tx = contract.functions.updateVerificationStatus(
                        hash_bytes32, status_code, review_note or action
                    ).transact({"from": acct})
                    receipt = w3.eth.wait_for_transaction_receipt(tx)
                    tx_hash = "0x" + receipt["transactionHash"].hex().lstrip("0x")
                if tx_hash:
                    network_label = EVM_NETWORK_NAME
                    contract_addr = addr
            except Exception:
                tx_hash = ""

        if not tx_hash:
            tx_hash = _compute_chain_tx_hash(
                block_index=idx,
                prev_anchor_hash=prev_hash,
                sha256_hash=sha256_hash.lower(),
                action=action,
                document_id=str(doc_id),
            )

        return self.repo.add_anchor(
            document_id=doc_id,
            block_index=idx,
            sha256_hash=sha256_hash.lower(),
            action=action,
            prev_anchor_hash=prev_hash,
            tx_hash=tx_hash,
            network=network_label,
            contract_address=contract_addr,
        )

    def register_document(
        self,
        user: User,
        payload: DocumentCreateRequest,
        ip_address: str = "",
    ) -> DocumentDetailResponse:
        if payload.business_id is not None:
            biz = self.biz_repo.get_by_id(payload.business_id)
            if biz is None:
                raise AppException("BUSINESS_NOT_FOUND", "Business not found", 404)
            role = self._role_name(user)
            if role != ROLE_SUPER_ADMIN and biz.owner_id != user.id:
                raise AppException("FORBIDDEN", "Cannot attach document to another user's business", 403)

        doc = self.repo.create_document(
            owner_id=user.id,
            business_id=payload.business_id,
            file_name=payload.file_name.strip(),
            doc_type=payload.doc_type.strip(),
            file_size_bytes=payload.file_size_bytes,
            sha256_hash=payload.sha256_hash,
            expires_at=payload.expires_at,
        )
        anchor = self._append_anchor(
            doc_id=doc.id,
            sha256_hash=doc.sha256_hash,
            action="DOCUMENT_REGISTERED",
            doc_type=doc.doc_type,
        )
        self.repo.add_verification_log(
            document_id=doc.id,
            actor_user_id=user.id,
            actor_role=self._role_name(user),
            event="SHA-256 fingerprint anchored to DocumentRegistry (Pending review)",
            status_after="Pending",
            note=f"tx={anchor.tx_hash[:18]}...",
        )
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="document.anchored",
            resource_type="document",
            resource_id=str(doc.id),
            detail=f"sha256={doc.sha256_hash[:16]}... tx={anchor.tx_hash[:18]}...",
            ip_address=ip_address,
            request_id=request_id_ctx.get(),
        )
        loaded = self.repo.get_by_id(doc.id)
        assert loaded is not None
        return self._serialize_doc(loaded)

    def list_documents(self, user: User, status_filter: str = "") -> List[DocumentDetailResponse]:
        role = self._role_name(user)
        if role in {ROLE_SUPER_ADMIN, ROLE_VERIFIER}:
            rows = self.repo.list_all(status_filter=status_filter)
        else:
            rows = self.repo.list_by_owner(user.id)
            if status_filter:
                rows = [r for r in rows if r.status == status_filter]
        return [self._serialize_doc(r) for r in rows]

    def get_document(self, user: User, doc_id: uuid.UUID) -> DocumentDetailResponse:
        doc = self.repo.get_by_id(doc_id)
        if doc is None:
            raise AppException("DOCUMENT_NOT_FOUND", "Document not found", 404)
        self._verify_read_access(user, doc)
        return self._serialize_doc(doc)

    def verify_or_reject_document(
        self,
        verifier: User,
        doc_id: uuid.UUID,
        payload: DocumentVerifyDecisionRequest,
        ip_address: str = "",
    ) -> DocumentDetailResponse:
        doc = self.repo.get_by_id(doc_id)
        if doc is None:
            raise AppException("DOCUMENT_NOT_FOUND", "Document not found", 404)

        action_name = f"DOCUMENT_{payload.status.upper()}"
        anchor = self._append_anchor(
            doc_id=doc.id,
            sha256_hash=doc.sha256_hash,
            action=action_name,
            doc_type=doc.doc_type,
            review_note=payload.note,
        )
        updated = self.repo.update_status(doc, payload.status)
        self.repo.add_verification_log(
            document_id=doc.id,
            actor_user_id=verifier.id,
            actor_role=self._role_name(verifier),
            event=f"Document marked {payload.status} on DocumentRegistry",
            status_after=payload.status,
            note=payload.note or f"Anchored tx={anchor.tx_hash[:18]}...",
        )
        self.auth_repo.log_audit(
            actor_user_id=verifier.id,
            action=f"document.{payload.status.lower()}",
            resource_type="document",
            resource_id=str(doc.id),
            detail=f"status={payload.status}; tx={anchor.tx_hash[:18]}...",
            ip_address=ip_address,
            request_id=request_id_ctx.get(),
        )
        refreshed = self.repo.get_by_id(updated.id)
        assert refreshed is not None
        return self._serialize_doc(refreshed)

    def check_integrity(
        self,
        user: User,
        doc_id: uuid.UUID,
        provided_sha256: str,
    ) -> IntegrityCheckResponse:
        doc = self.repo.get_by_id(doc_id)
        if doc is None:
            raise AppException("DOCUMENT_NOT_FOUND", "Document not found", 404)
        self._verify_read_access(user, doc)

        provided = provided_sha256.lower()
        hash_matches = doc.sha256_hash.lower() == provided

        chain_valid = len(doc.anchors) > 0
        for anchor in doc.anchors:
            if anchor.network == EVM_NETWORK_NAME:
                evm = _get_evm_contract()
                if evm is not None:
                    _, contract, _ = evm
                    evm_res = contract.functions.verifyHash(bytes.fromhex(doc.sha256_hash.lower())).call()
                    if not evm_res[0]:
                        chain_valid = False
                        break
                    continue
            expected_tx = _compute_chain_tx_hash(
                block_index=anchor.block_index,
                prev_anchor_hash=anchor.prev_anchor_hash,
                sha256_hash=anchor.sha256_hash,
                action=anchor.action,
                document_id=str(doc.id),
            )
            if anchor.tx_hash != expected_tx or anchor.sha256_hash != doc.sha256_hash:
                chain_valid = False
                break

        if hash_matches and chain_valid:
            msg = "Integrity Verified: SHA-256 matches original fingerprint and all blockchain anchors are intact."
        elif not hash_matches:
            msg = "TAMPER ALERT: Provided SHA-256 fingerprint does NOT match the anchored document hash!"
        else:
            msg = "CHAIN ALERT: Document anchor hash-chain verification failed!"

        return IntegrityCheckResponse(
            document_id=doc.id,
            matches_registered_hash=hash_matches,
            chain_integrity_valid=chain_valid,
            registered_hash=doc.sha256_hash,
            provided_hash=provided,
            verification_status=doc.status,
            anchor_count=len(doc.anchors),
            message=msg,
        )

    def delete_document(self, user: User, doc_id: uuid.UUID) -> None:
        doc = self.repo.get_by_id(doc_id)
        if doc is None:
            raise AppException("DOCUMENT_NOT_FOUND", "Document not found", 404)
        role = self._role_name(user)
        if role != ROLE_SUPER_ADMIN and doc.owner_id != user.id:
            raise AppException("FORBIDDEN", "Only owner or Super Admin can delete this document", 403)
        self.repo.delete_document(doc)
