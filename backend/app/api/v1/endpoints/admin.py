"""Super Admin RBAC user management and audit log endpoints."""

from typing import List
import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import ROLE_SUPER_ADMIN
from app.models.auth import User
from app.schemas.auth import AuditLogResponse, RoleUpdateRequest, UserProfileResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/users", response_model=List[UserProfileResponse])
def list_users(
    _: User = Depends(require_roles(ROLE_SUPER_ADMIN)),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> List[UserProfileResponse]:
    return AuthService(settings, db).list_users_admin()


@router.patch("/users/{user_id}/role", response_model=UserProfileResponse)
def update_user_role(
    user_id: uuid.UUID,
    payload: RoleUpdateRequest,
    request: Request,
    current_admin: User = Depends(require_roles(ROLE_SUPER_ADMIN)),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    ip = request.client.host if request.client else ""
    return AuthService(settings, db).update_user_role_admin(
        current_admin,
        user_id,
        payload.role_name,
        ip_address=ip,
    )


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def list_audit_logs(
    _: User = Depends(require_roles(ROLE_SUPER_ADMIN)),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> List[AuditLogResponse]:
    return AuthService(settings, db).list_audit_logs_admin()
