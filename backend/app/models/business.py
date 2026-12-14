"""Phase 2 ORM model for rural micro-enterprise business profiles."""

from typing import TYPE_CHECKING, List
import uuid

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import Uuid

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.auth import User


class Business(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Entrepreneur business profile created during onboarding or management."""

    __tablename__ = "businesses"

    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    business_type: Mapped[str] = mapped_column(
        String(80), nullable=False, default="Sole Proprietorship"
    )
    location: Mapped[str] = mapped_column(String(160), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    district: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    years_of_operation: Mapped[str] = mapped_column(String(40), nullable=False, default="1-3 years")
    initial_investment: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    monthly_revenue: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    monthly_expenses: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    employees: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    goals: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    owner: Mapped["User"] = relationship("User", back_populates="businesses")
