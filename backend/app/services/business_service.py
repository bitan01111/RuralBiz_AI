"""Onboarding and Business Profile service enforcing RBAC and resource ownership."""

from typing import List
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.logging import request_id_ctx
from app.core.security import ROLE_ADVISOR, ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN
from app.models.auth import User
from app.models.business import Business
from app.repositories.auth_repository import AuthRepository
from app.repositories.business_repository import BusinessRepository
from app.schemas.business import (
    BusinessCreateRequest,
    BusinessResponse,
    BusinessUpdateRequest,
    OnboardingRequest,
    OnboardingResponse,
)
from app.services.auth_service import to_user_profile


class BusinessService:
    """Manages business profiles and onboarding with strict ownership enforcement."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)

    def _role_name(self, user: User) -> str:
        return user.role.name if user.role else ROLE_ENTREPRENEUR

    def _assert_read_access(self, user: User, business: Business) -> None:
        role = self._role_name(user)
        if role in (ROLE_SUPER_ADMIN, ROLE_ADVISOR):
            return
        if role == ROLE_ENTREPRENEUR and business.owner_id == user.id:
            return
        raise AppException("FORBIDDEN", "You do not have access to this business", 403)

    def _assert_write_access(self, user: User, business: Business) -> None:
        role = self._role_name(user)
        if role == ROLE_SUPER_ADMIN:
            return
        if role == ROLE_ENTREPRENEUR and business.owner_id == user.id:
            return
        raise AppException("FORBIDDEN", "You cannot modify this business profile", 403)

    def list_businesses(self, user: User) -> List[BusinessResponse]:
        role = self._role_name(user)
        if role in (ROLE_SUPER_ADMIN, ROLE_ADVISOR):
            records = self.biz_repo.list_all()
        elif role == ROLE_ENTREPRENEUR:
            records = self.biz_repo.list_by_owner(user.id)
        else:
            raise AppException("FORBIDDEN", "Role is not permitted to list business profiles", 403)
        return [BusinessResponse.model_validate(b) for b in records]

    def create_business(
        self,
        user: User,
        payload: BusinessCreateRequest,
        ip_address: str = "",
    ) -> BusinessResponse:
        role = self._role_name(user)
        if role not in (ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN):
            raise AppException("FORBIDDEN", "Role cannot create business profiles", 403)

        business = self.biz_repo.create(
            owner_id=user.id,
            name=payload.name.strip(),
            category=payload.category.strip(),
            business_type=payload.business_type.strip(),
            location=payload.location.strip(),
            state=payload.state.strip() or user.state,
            district=payload.district.strip() or user.district,
            years_of_operation=payload.years_of_operation.strip(),
            initial_investment=payload.initial_investment,
            monthly_revenue=payload.monthly_revenue,
            monthly_expenses=payload.monthly_expenses,
            employees=payload.employees,
            goals=payload.goals,
            is_primary=payload.is_primary,
        )
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="BUSINESS_CREATED",
            resource_type="business",
            resource_id=str(business.id),
            detail=business.name,
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return BusinessResponse.model_validate(business)

    def get_business(self, user: User, business_id: uuid.UUID) -> BusinessResponse:
        business = self.biz_repo.get_by_id(business_id)
        if business is None:
            raise AppException("BUSINESS_NOT_FOUND", "Business profile not found", 404)
        self._assert_read_access(user, business)
        return BusinessResponse.model_validate(business)

    def update_business(
        self,
        user: User,
        business_id: uuid.UUID,
        payload: BusinessUpdateRequest,
        ip_address: str = "",
    ) -> BusinessResponse:
        business = self.biz_repo.get_by_id(business_id)
        if business is None:
            raise AppException("BUSINESS_NOT_FOUND", "Business profile not found", 404)
        self._assert_write_access(user, business)

        updated = self.biz_repo.update(
            business,
            name=payload.name,
            category=payload.category,
            business_type=payload.business_type,
            location=payload.location,
            state=payload.state,
            district=payload.district,
            years_of_operation=payload.years_of_operation,
            initial_investment=payload.initial_investment,
            monthly_revenue=payload.monthly_revenue,
            monthly_expenses=payload.monthly_expenses,
            employees=payload.employees,
            goals=payload.goals,
        )
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="BUSINESS_UPDATED",
            resource_type="business",
            resource_id=str(updated.id),
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return BusinessResponse.model_validate(updated)

    def delete_business(self, user: User, business_id: uuid.UUID, ip_address: str = "") -> None:
        business = self.biz_repo.get_by_id(business_id)
        if business is None:
            raise AppException("BUSINESS_NOT_FOUND", "Business profile not found", 404)
        self._assert_write_access(user, business)
        self.biz_repo.delete(business)
        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="BUSINESS_DELETED",
            resource_type="business",
            resource_id=str(business_id),
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )

    def complete_onboarding(
        self,
        user: User,
        payload: OnboardingRequest,
        ip_address: str = "",
    ) -> OnboardingResponse:
        updated_user = self.auth_repo.update_user_profile(
            user,
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            state=payload.state.strip() or user.state,
            district=payload.district.strip() or user.district,
            preferred_language=payload.preferred_language.strip(),
            onboarding_completed=True,
        )

        existing = self.biz_repo.list_by_owner(user.id)
        if existing:
            business = self.biz_repo.update(
                existing[0],
                name=payload.business_name.strip(),
                category=payload.business_category.strip(),
                business_type=payload.business_type.strip(),
                location=payload.business_location.strip(),
                state=payload.state.strip() or user.state,
                district=payload.district.strip() or user.district,
                years_of_operation=payload.years_of_operation.strip(),
                initial_investment=payload.initial_investment,
                monthly_revenue=payload.monthly_revenue,
                monthly_expenses=payload.monthly_expenses,
                employees=payload.employees,
                goals=payload.goals,
            )
        else:
            business = self.biz_repo.create(
                owner_id=user.id,
                name=payload.business_name.strip(),
                category=payload.business_category.strip(),
                business_type=payload.business_type.strip(),
                location=payload.business_location.strip(),
                state=payload.state.strip() or user.state,
                district=payload.district.strip() or user.district,
                years_of_operation=payload.years_of_operation.strip(),
                initial_investment=payload.initial_investment,
                monthly_revenue=payload.monthly_revenue,
                monthly_expenses=payload.monthly_expenses,
                employees=payload.employees,
                goals=payload.goals,
                is_primary=True,
            )

        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="ONBOARDING_COMPLETED",
            resource_type="business",
            resource_id=str(business.id),
            detail=business.name,
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return OnboardingResponse(
            user=to_user_profile(updated_user),
            business=BusinessResponse.model_validate(business),
        )
