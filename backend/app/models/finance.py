"""Phase 4 ORM models for financial_records and transactions."""

from datetime import datetime, timezone
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import Uuid

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class FinancialRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Monthly aggregated financial ledger record for an enterprise."""

    __tablename__ = "financial_records"

    business_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    period_month: Mapped[str] = mapped_column(String(7), nullable=False)  # YYYY-MM
    total_revenue: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    total_expenses: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    net_profit: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    cash_balance: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    business = relationship("Business")
    owner = relationship("User")

    __table_args__ = (
        Index("ix_financial_records_biz_month", "business_id", "period_month"),
    )


class Transaction(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Individual income or expense transaction with Isolation Forest anomaly metadata."""

    __tablename__ = "transactions"

    business_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    transaction_type: Mapped[str] = mapped_column(String(20), nullable=False)  # income | expense
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True,
    )
    payment_mode: Mapped[str] = mapped_column(String(40), nullable=False, default="UPI")
    counterparty: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    description: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    is_anomaly: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    anomaly_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    anomaly_reason: Mapped[str] = mapped_column(String(255), nullable=False, default="")

    business = relationship("Business")
    owner = relationship("User")
