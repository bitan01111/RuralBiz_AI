"""Repository for persisted BusinessPlan records."""

from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.business_plan import BusinessPlan


class BusinessPlanRepository:
    """Data-access layer for generated business plans."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(
        self,
        *,
        owner_id: uuid.UUID,
        business_id: Optional[uuid.UUID],
        plan_data: Dict[str, Any],
        state: str,
        district: str,
    ) -> BusinessPlan:
        plan = BusinessPlan(
            owner_id=owner_id,
            business_id=business_id,
            title=plan_data["title"],
            business_category=plan_data["business_category"],
            location=plan_data["location"],
            state=state,
            district=district,
            initial_investment=plan_data["initial_investment"],
            estimated_monthly_revenue=plan_data["estimated_monthly_revenue"],
            estimated_monthly_expenses=plan_data["estimated_monthly_expenses"],
            estimated_monthly_profit=plan_data["estimated_monthly_profit"],
            payback_months=plan_data["payback_months"],
            equipment_items=plan_data["equipment_items"],
            expense_breakdown=plan_data["expense_breakdown"],
            revenue_model=plan_data["revenue_model"],
            marketing_strategy=plan_data["marketing_strategy"],
            advisory_summary=plan_data["advisory_summary"],
            opportunity_scores=plan_data["opportunity_scores"],
            is_synthetic_benchmark=plan_data["is_synthetic_benchmark"],
        )
        self.db.add(plan)
        self.db.commit()
        self.db.refresh(plan)
        return plan

    def get_by_id(self, plan_id: uuid.UUID) -> Optional[BusinessPlan]:
        return self.db.scalar(select(BusinessPlan).where(BusinessPlan.id == plan_id))

    def list_by_owner(self, owner_id: uuid.UUID) -> List[BusinessPlan]:
        stmt = (
            select(BusinessPlan)
            .where(BusinessPlan.owner_id == owner_id)
            .order_by(BusinessPlan.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all(self, limit: int = 100) -> List[BusinessPlan]:
        stmt = select(BusinessPlan).order_by(BusinessPlan.created_at.desc()).limit(limit)
        return list(self.db.scalars(stmt).all())

    def delete(self, plan: BusinessPlan) -> None:
        self.db.delete(plan)
        self.db.commit()
