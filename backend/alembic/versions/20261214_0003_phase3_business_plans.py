"""Phase 3 business_plans table

Revision ID: 20261214_0003
Revises: 20261214_0002
Create Date: 2026-12-14 00:03:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261214_0003"
down_revision: Union[str, None] = "20261214_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "business_plans",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("business_category", sa.String(length=120), nullable=False),
        sa.Column("location", sa.String(length=180), nullable=False),
        sa.Column("state", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("district", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("initial_investment", sa.Float(), nullable=False, server_default="0"),
        sa.Column("estimated_monthly_revenue", sa.Float(), nullable=False, server_default="0"),
        sa.Column("estimated_monthly_expenses", sa.Float(), nullable=False, server_default="0"),
        sa.Column("estimated_monthly_profit", sa.Float(), nullable=False, server_default="0"),
        sa.Column("payback_months", sa.Integer(), nullable=True),
        sa.Column("equipment_items", sa.JSON(), nullable=False),
        sa.Column("expense_breakdown", sa.JSON(), nullable=False),
        sa.Column("revenue_model", sa.JSON(), nullable=False),
        sa.Column("marketing_strategy", sa.JSON(), nullable=False),
        sa.Column("advisory_summary", sa.JSON(), nullable=False),
        sa.Column("opportunity_scores", sa.JSON(), nullable=False),
        sa.Column("is_synthetic_benchmark", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_business_plans_owner_id", "business_plans", ["owner_id"], unique=False)
    op.create_index("ix_business_plans_business_id", "business_plans", ["business_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_business_plans_business_id", table_name="business_plans")
    op.drop_index("ix_business_plans_owner_id", table_name="business_plans")
    op.drop_table("business_plans")
