"""Entrepreneur 4-step onboarding completion endpoint."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.core.security import ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN
from app.models.auth import User
from app.schemas.business import OnboardingRequest, OnboardingResponse
from app.services.business_service import BusinessService

router = APIRouter(prefix="/onboarding", tags=["Onboarding"])


@router.post("", response_model=OnboardingResponse)
def complete_onboarding(
    payload: OnboardingRequest,
    request: Request,
    current_user: User = Depends(require_roles(ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN)),
    db: Session = Depends(get_db),
) -> OnboardingResponse:
    ip = request.client.host if request.client else ""
    return BusinessService(db).complete_onboarding(current_user, payload, ip_address=ip)
