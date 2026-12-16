"""Authentication, token rotation, profile, and consent endpoints."""

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.middleware.rate_limit import RateLimiter
from app.models.auth import User
from app.schemas.auth import (
    ConsentRequest,
    ConsentResponse,
    LoginRequest,
    LogoutRequest,
    MeResponse,
    MessageResponse,
    RefreshTokenRequest,
    RegisterRequest,
    TokenPairResponse,
    UserProfileResponse,
    UserUpdateRequest,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])
auth_rate_limit = RateLimiter(max_requests=20, window_seconds=60, scope="auth")
login_rate_limit = RateLimiter(max_requests=10, window_seconds=60, scope="auth_login")


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else ""


@router.post(
    "/register",
    response_model=TokenPairResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(auth_rate_limit)],
)
def register(
    payload: RegisterRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> TokenPairResponse:
    return AuthService(settings, db).register(payload, ip_address=_client_ip(request))


@router.post(
    "/login",
    response_model=TokenPairResponse,
    dependencies=[Depends(login_rate_limit)],
)
def login(
    payload: LoginRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> TokenPairResponse:
    return AuthService(settings, db).login(payload, ip_address=_client_ip(request))


@router.post("/refresh", response_model=TokenPairResponse)
def refresh_tokens(
    payload: RefreshTokenRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> TokenPairResponse:
    return AuthService(settings, db).refresh(
        payload.refresh_token,
        ip_address=_client_ip(request),
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    payload: LogoutRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> MessageResponse:
    AuthService(settings, db).logout(
        current_user,
        payload.refresh_token,
        ip_address=_client_ip(request),
    )
    return MessageResponse(message="Logged out successfully")


@router.get("/me", response_model=MeResponse)
def get_me(
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> MeResponse:
    return AuthService(settings, db).get_me(current_user)


@router.put("/me", response_model=UserProfileResponse)
def update_me(
    payload: UserUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    return AuthService(settings, db).update_me(
        current_user,
        payload,
        ip_address=_client_ip(request),
    )


@router.post("/consents", response_model=ConsentResponse, status_code=status.HTTP_201_CREATED)
def record_consent(
    payload: ConsentRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> ConsentResponse:
    return AuthService(settings, db).record_consent(
        current_user,
        payload,
        ip_address=_client_ip(request),
    )
