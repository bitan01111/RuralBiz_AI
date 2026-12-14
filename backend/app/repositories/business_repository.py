"""Repository for Business profiles with explicit owner filtering."""

from typing import List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.business import Business


class BusinessRepository:
    """Data-access layer for entrepreneur Business profiles."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(
        self,
        *,
        owner_id: uuid.UUID,
        name: str,
        category: str,
        business_type: str,
        location: str,
        state: str,
        district: str,
        years_of_operation: str,
        initial_investment: float,
        monthly_revenue: float,
        monthly_expenses: float,
        employees: int,
        goals: List[str],
        is_primary: bool = True,
    ) -> Business:
        business = Business(
            owner_id=owner_id,
            name=name,
            category=category,
            business_type=business_type,
            location=location,
            state=state,
            district=district,
            years_of_operation=years_of_operation,
            initial_investment=initial_investment,
            monthly_revenue=monthly_revenue,
            monthly_expenses=monthly_expenses,
            employees=employees,
            goals=goals,
            is_primary=is_primary,
        )
        self.db.add(business)
        self.db.commit()
        self.db.refresh(business)
        return business

    def get_by_id(self, business_id: uuid.UUID) -> Optional[Business]:
        return self.db.scalar(select(Business).where(Business.id == business_id))

    def list_by_owner(self, owner_id: uuid.UUID) -> List[Business]:
        stmt = (
            select(Business)
            .where(Business.owner_id == owner_id)
            .order_by(Business.is_primary.desc(), Business.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all(self, limit: int = 100) -> List[Business]:
        stmt = select(Business).order_by(Business.created_at.desc()).limit(limit)
        return list(self.db.scalars(stmt).all())

    def update(self, business: Business, **updates: object) -> Business:
        for field, value in updates.items():
            if value is not None and hasattr(business, field):
                setattr(business, field, value)
        self.db.commit()
        self.db.refresh(business)
        return business

    def delete(self, business: Business) -> None:
        self.db.delete(business)
        self.db.commit()
