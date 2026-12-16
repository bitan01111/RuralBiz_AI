"""Phase 4 financial_records, transactions, forecasts, risk_assessments, model_registry, model_predictions

Revision ID: 20261214_0004
Revises: 20261214_0003
Create Date: 2026-12-14 00:04:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261214_0004"
down_revision: Union[str, None] = "20261214_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "financial_records",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("period_month", sa.String(length=7), nullable=False),
        sa.Column("total_revenue", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_expenses", sa.Float(), nullable=False, server_default="0"),
        sa.Column("net_profit", sa.Float(), nullable=False, server_default="0"),
        sa.Column("cash_balance", sa.Float(), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_synthetic", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_financial_records_business_id", "financial_records", ["business_id"], unique=False)
    op.create_index("ix_financial_records_owner_id", "financial_records", ["owner_id"], unique=False)
    op.create_index("ix_financial_records_biz_month", "financial_records", ["business_id", "period_month"], unique=False)

    op.create_table(
        "transactions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("transaction_type", sa.String(length=20), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payment_mode", sa.String(length=40), nullable=False, server_default="UPI"),
        sa.Column("counterparty", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("description", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("is_anomaly", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("anomaly_score", sa.Float(), nullable=True),
        sa.Column("anomaly_reason", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_transactions_business_id", "transactions", ["business_id"], unique=False)
    op.create_index("ix_transactions_owner_id", "transactions", ["owner_id"], unique=False)
    op.create_index("ix_transactions_category", "transactions", ["category"], unique=False)
    op.create_index("ix_transactions_occurred_at", "transactions", ["occurred_at"], unique=False)
    op.create_index("ix_transactions_is_anomaly", "transactions", ["is_anomaly"], unique=False)

    op.create_table(
        "forecasts",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("model_version", sa.String(length=100), nullable=False),
        sa.Column("horizon_months", sa.Integer(), nullable=False, server_default="6"),
        sa.Column("predicted_series", sa.JSON(), nullable=False),
        sa.Column("cash_shortage_alert", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("shortage_months", sa.JSON(), nullable=False),
        sa.Column("metrics", sa.JSON(), nullable=False),
        sa.Column("is_synthetic_model", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_forecasts_business_id", "forecasts", ["business_id"], unique=False)
    op.create_index("ix_forecasts_owner_id", "forecasts", ["owner_id"], unique=False)

    op.create_table(
        "risk_assessments",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("model_version", sa.String(length=100), nullable=False),
        sa.Column("overall_score", sa.Integer(), nullable=False),
        sa.Column("risk_category", sa.String(length=30), nullable=False),
        sa.Column("financial_risk", sa.Integer(), nullable=False),
        sa.Column("operational_risk", sa.Integer(), nullable=False),
        sa.Column("market_risk", sa.Integer(), nullable=False),
        sa.Column("top_drivers", sa.JSON(), nullable=False),
        sa.Column("early_warnings", sa.JSON(), nullable=False),
        sa.Column("mitigations", sa.JSON(), nullable=False),
        sa.Column("is_synthetic_model", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_risk_assessments_business_id", "risk_assessments", ["business_id"], unique=False)
    op.create_index("ix_risk_assessments_owner_id", "risk_assessments", ["owner_id"], unique=False)

    op.create_table(
        "model_registry",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("model_name", sa.String(length=80), nullable=False),
        sa.Column("model_version", sa.String(length=40), nullable=False),
        sa.Column("algorithm", sa.String(length=80), nullable=False),
        sa.Column("task_type", sa.String(length=60), nullable=False),
        sa.Column("metrics", sa.JSON(), nullable=False),
        sa.Column("feature_names", sa.JSON(), nullable=False),
        sa.Column("eda_summary", sa.JSON(), nullable=False),
        sa.Column("comparison_results", sa.JSON(), nullable=False),
        sa.Column("artifact_path", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_synthetic_training_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_model_registry_model_name", "model_registry", ["model_name"], unique=False)

    op.create_table(
        "model_predictions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("model_registry_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("business_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("model_name", sa.String(length=80), nullable=False),
        sa.Column("confidence_or_score", sa.Float(), nullable=True),
        sa.Column("input_payload", sa.JSON(), nullable=False),
        sa.Column("prediction_output", sa.JSON(), nullable=False),
        sa.Column("explanation", sa.JSON(), nullable=False),
        sa.Column("is_synthetic_model", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["model_registry_id"], ["model_registry.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_model_predictions_model_registry_id", "model_predictions", ["model_registry_id"], unique=False)
    op.create_index("ix_model_predictions_business_id", "model_predictions", ["business_id"], unique=False)
    op.create_index("ix_model_predictions_owner_id", "model_predictions", ["owner_id"], unique=False)
    op.create_index("ix_model_predictions_model_name", "model_predictions", ["model_name"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_model_predictions_model_name", table_name="model_predictions")
    op.drop_index("ix_model_predictions_owner_id", table_name="model_predictions")
    op.drop_index("ix_model_predictions_business_id", table_name="model_predictions")
    op.drop_index("ix_model_predictions_model_registry_id", table_name="model_predictions")
    op.drop_table("model_predictions")
    op.drop_index("ix_model_registry_model_name", table_name="model_registry")
    op.drop_table("model_registry")
    op.drop_index("ix_risk_assessments_owner_id", table_name="risk_assessments")
    op.drop_index("ix_risk_assessments_business_id", table_name="risk_assessments")
    op.drop_table("risk_assessments")
    op.drop_index("ix_forecasts_owner_id", table_name="forecasts")
    op.drop_index("ix_forecasts_business_id", table_name="forecasts")
    op.drop_table("forecasts")
    op.drop_index("ix_transactions_is_anomaly", table_name="transactions")
    op.drop_index("ix_transactions_occurred_at", table_name="transactions")
    op.drop_index("ix_transactions_category", table_name="transactions")
    op.drop_index("ix_transactions_owner_id", table_name="transactions")
    op.drop_index("ix_transactions_business_id", table_name="transactions")
    op.drop_table("transactions")
    op.drop_index("ix_financial_records_biz_month", table_name="financial_records")
    op.drop_index("ix_financial_records_owner_id", table_name="financial_records")
    op.drop_index("ix_financial_records_business_id", table_name="financial_records")
    op.drop_table("financial_records")
