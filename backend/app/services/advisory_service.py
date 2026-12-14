"""Advisory, hyperlocal opportunity intelligence, and business plan service."""

from pathlib import Path
import sys
from typing import List
import uuid

from sqlalchemy.orm import Session

# Ensure repository root is importable for ai_engine when running from backend/
_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.append(str(_REPO_ROOT))

from ai_engine.demand_prediction import (  # noqa: E402
    generate_structured_business_plan,
    score_hyperlocal_opportunities,
)
from app.core.exceptions import AppException  # noqa: E402
from app.core.logging import request_id_ctx  # noqa: E402
from app.core.security import ROLE_ADVISOR, ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN  # noqa: E402
from app.models.auth import User  # noqa: E402
from app.models.business_plan import BusinessPlan  # noqa: E402
from app.repositories.auth_repository import AuthRepository  # noqa: E402
from app.repositories.business_plan_repository import BusinessPlanRepository  # noqa: E402
from app.repositories.business_repository import BusinessRepository  # noqa: E402
from app.schemas.advisory import (  # noqa: E402
    BusinessPlanGenerateRequest,
    BusinessPlanResponse,
    OpportunityQueryRequest,
    OpportunityQueryResponse,
)


class AdvisoryService:
    """Orchestrates hyperlocal opportunities and persisted business plans."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.plan_repo = BusinessPlanRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)

    def _role_name(self, user: User) -> str:
        return user.role.name if user.role else ROLE_ENTREPRENEUR

    def _assert_read_access(self, user: User, plan: BusinessPlan) -> None:
        role = self._role_name(user)
        if role in (ROLE_SUPER_ADMIN, ROLE_ADVISOR):
            return
        if role == ROLE_ENTREPRENEUR and plan.owner_id == user.id:
            return
        raise AppException("FORBIDDEN", "You do not have access to this business plan", 403)

    def _assert_write_access(self, user: User, plan: BusinessPlan) -> None:
        role = self._role_name(user)
        if role == ROLE_SUPER_ADMIN:
            return
        if role == ROLE_ENTREPRENEUR and plan.owner_id == user.id:
            return
        raise AppException("FORBIDDEN", "You cannot modify or delete this business plan", 403)

    def query_opportunities(self, payload: OpportunityQueryRequest) -> OpportunityQueryResponse:
        result = score_hyperlocal_opportunities(
            state=payload.state,
            district=payload.district,
            available_capital_inr=payload.available_capital_inr,
            preferred_sector=payload.preferred_sector,
            local_resources=payload.local_resources,
        )
        return OpportunityQueryResponse.model_validate(result)

    def generate_and_save_plan(
        self,
        user: User,
        payload: BusinessPlanGenerateRequest,
        ip_address: str = "",
    ) -> BusinessPlanResponse:
        role = self._role_name(user)
        if role not in (ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN):
            raise AppException("FORBIDDEN", "Role cannot create business plans", 403)

        if payload.business_id is not None:
            business = self.biz_repo.get_by_id(payload.business_id)
            if business is None:
                raise AppException("BUSINESS_NOT_FOUND", "Linked business not found", 404)
            if role != ROLE_SUPER_ADMIN and business.owner_id != user.id:
                raise AppException("FORBIDDEN", "Cannot attach plan to another user's business", 403)

        plan_dict = generate_structured_business_plan(
            title=payload.title.strip(),
            business_category=payload.business_category.strip(),
            location=payload.location.strip(),
            state=payload.state.strip() or user.state,
            district=payload.district.strip() or user.district,
            initial_investment=payload.initial_investment,
            monthly_revenue=payload.monthly_revenue,
            monthly_expenses=payload.monthly_expenses,
            challenges=payload.challenges.strip(),
            goals=payload.goals.strip(),
        )
        plan = self.plan_repo.create(
            owner_id=user.id,
            business_id=payload.business_id,
            plan_data=plan_dict,
            state=payload.state.strip() or user.state,
            district=payload.district.strip() or user.district,
        )
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="BUSINESS_PLAN_GENERATED",
            resource_type="business_plan",
            resource_id=str(plan.id),
            detail=plan.title,
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return BusinessPlanResponse.model_validate(plan)

    def list_plans(self, user: User) -> List[BusinessPlanResponse]:
        role = self._role_name(user)
        if role in (ROLE_SUPER_ADMIN, ROLE_ADVISOR):
            plans = self.plan_repo.list_all()
        elif role == ROLE_ENTREPRENEUR:
            plans = self.plan_repo.list_by_owner(user.id)
        else:
            raise AppException("FORBIDDEN", "Role is not permitted to list business plans", 403)
        return [BusinessPlanResponse.model_validate(p) for p in plans]

    def get_plan(self, user: User, plan_id: uuid.UUID) -> BusinessPlanResponse:
        plan = self.plan_repo.get_by_id(plan_id)
        if plan is None:
            raise AppException("PLAN_NOT_FOUND", "Business plan not found", 404)
        self._assert_read_access(user, plan)
        return BusinessPlanResponse.model_validate(plan)

    def delete_plan(self, user: User, plan_id: uuid.UUID, ip_address: str = "") -> None:
        plan = self.plan_repo.get_by_id(plan_id)
        if plan is None:
            raise AppException("PLAN_NOT_FOUND", "Business plan not found", 404)
        self._assert_write_access(user, plan)
        self.plan_repo.delete(plan)
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="BUSINESS_PLAN_DELETED",
            resource_type="business_plan",
            resource_id=str(plan_id),
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
