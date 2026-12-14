"""Phase 3 ORM model for generated structured business plans."""

from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import Uuid

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class BusinessPlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Persisted structured business plan and advisory report owned by a user."""

    __tablename__ = "business_plans"

    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    business_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("businesses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    business_category: Mapped[str] = mapped_column(String(120), nullable=False)
    location: Mapped[str] = mapped_column(String(180), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    district: Mapped[str] = mapped_column(String(80), nullable=False, default="")

    initial_investment: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    estimated_monthly_revenue: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    estimated_monthly_expenses: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    estimated_monthly_profit: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    payback_months: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    equipment_items: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    expense_breakdown: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    revenue_model: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    marketing_strategy: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    advisory_summary: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    opportunity_scores: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)

    is_synthetic_benchmark: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    owner = relationship("User")
    business = relationship("Business")
