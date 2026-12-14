"""FastAPI authentication and RBAC dependencies."""

from typing import Callable
import uuid

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import decode_access_token
from app.models.auth import User
from app.repositories.auth_repository import AuthRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate the authenticated user from a Bearer JWT access token."""
    if credentials is None or not credentials.credentials:
        raise AppException("UNAUTHORIZED", "Authentication credentials missing", 401)

    claims = decode_access_token(credentials.credentials, settings)
    try:
        user_id = uuid.UUID(claims["sub"])
    except ValueError as exc:
        raise AppException("INVALID_TOKEN", "Invalid subject claim", 401) from exc

    user = AuthRepository(db).get_user_by_id(user_id)
    if user is None or not user.is_active:
        raise AppException("UNAUTHORIZED", "User account not found or inactive", 401)
    return user


def require_roles(*allowed_roles: str) -> Callable[[User], User]:
    """Build a dependency enforcing that current_user belongs to allowed RBAC roles."""

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        role_name = current_user.role.name if current_user.role else ""
        if role_name not in allowed_roles:
            raise AppException(
                "FORBIDDEN",
                f"Access requires one of roles: {', '.join(allowed_roles)}",
                403,
            )
        return current_user

    return _checker
