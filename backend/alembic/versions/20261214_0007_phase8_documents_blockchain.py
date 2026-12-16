"""Phase 8 documents, verification_logs, and blockchain_anchors

Revision ID: 20261214_0007
Revises: 20261214_0006
Create Date: 2026-12-15 00:25:00+00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261214_0007"
down_revision: Union[str, None] = "20261214_0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "documents",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "owner_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "business_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("businesses.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("file_name", sa.String(length=220), nullable=False),
        sa.Column("doc_type", sa.String(length=100), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("storage_key", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("ocr_status", sa.String(length=30), nullable=False),
        sa.Column("expires_at", sa.String(length=30), nullable=True),
        sa.Column("extracted_metadata", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_documents_owner_id", "documents", ["owner_id"])
    op.create_index("ix_documents_business_id", "documents", ["business_id"])
    op.create_index("ix_documents_sha256_hash", "documents", ["sha256_hash"])
    op.create_index("ix_documents_status", "documents", ["status"])

    op.create_table(
        "verification_logs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "actor_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("actor_role", sa.String(length=40), nullable=False),
        sa.Column("event", sa.String(length=160), nullable=False),
        sa.Column("status_after", sa.String(length=30), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_verification_logs_document_id", "verification_logs", ["document_id"])

    op.create_table(
        "blockchain_anchors",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("block_index", sa.Integer(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("action", sa.String(length=40), nullable=False),
        sa.Column("prev_anchor_hash", sa.String(length=64), nullable=False),
        sa.Column("tx_hash", sa.String(length=66), nullable=False),
        sa.Column("network", sa.String(length=80), nullable=False),
        sa.Column("contract_address", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_blockchain_anchors_document_id", "blockchain_anchors", ["document_id"])
    op.create_index("ix_blockchain_anchors_block_index", "blockchain_anchors", ["block_index"])
    op.create_index("ix_blockchain_anchors_sha256_hash", "blockchain_anchors", ["sha256_hash"])
    op.create_index("ix_blockchain_anchors_tx_hash", "blockchain_anchors", ["tx_hash"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_blockchain_anchors_tx_hash", table_name="blockchain_anchors")
    op.drop_index("ix_blockchain_anchors_sha256_hash", table_name="blockchain_anchors")
    op.drop_index("ix_blockchain_anchors_block_index", table_name="blockchain_anchors")
    op.drop_index("ix_blockchain_anchors_document_id", table_name="blockchain_anchors")
    op.drop_table("blockchain_anchors")
    op.drop_index("ix_verification_logs_document_id", table_name="verification_logs")
    op.drop_table("verification_logs")
    op.drop_index("ix_documents_status", table_name="documents")
    op.drop_index("ix_documents_sha256_hash", table_name="documents")
    op.drop_index("ix_documents_business_id", table_name="documents")
    op.drop_index("ix_documents_owner_id", table_name="documents")
    op.drop_table("documents")
