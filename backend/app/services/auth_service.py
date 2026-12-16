"""Authentication, JWT rotation, consent, and RBAC administration service."""

from datetime import datetime, timezone
from typing import List
import uuid

from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppException
from app.core.logging import request_id_ctx
from app.core.security import (
    ROLE_ENTREPRENEUR,
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.auth import User
from app.repositories.auth_repository import AuthRepository
from app.schemas.auth import (
    AuditLogResponse,
    ConsentRequest,
    ConsentResponse,
    LoginRequest,
    MeResponse,
    RegisterRequest,
    TokenPairResponse,
    UserProfileResponse,
    UserUpdateRequest,
)


def to_user_profile(user: User) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        state=user.state,
        district=user.district,
        preferred_language=user.preferred_language,
        role=user.role.name if user.role else ROLE_ENTREPRENEUR,
        is_active=user.is_active,
        onboarding_completed=user.onboarding_completed,
        created_at=user.created_at,
    )


class AuthService:
    """Business logic for authentication, token rotation, consents, and user roles."""

    def __init__(self, settings: Settings, db: Session) -> None:
        self.settings = settings
        self.db = db
        self.repo = AuthRepository(db)

    def _issue_token_pair(self, user: User, family_id: str | None = None) -> TokenPairResponse:
        role_name = user.role.name if user.role else ROLE_ENTREPRENEUR
        access_token, expires_in = create_access_token(user.id, role_name, self.settings)
        fam = family_id or str(uuid.uuid4())
        refresh_token, jti, exp = create_refresh_token(user.id, fam, self.settings)
        self.repo.store_refresh_token(
            user_id=user.id,
            token_jti=jti,
            token_hash=hash_token(refresh_token),
            family_id=fam,
            expires_at=exp,
        )
        return TokenPairResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=expires_in,
            user=to_user_profile(user),
        )

    def register(self, payload: RegisterRequest, ip_address: str = "") -> TokenPairResponse:
        self.repo.ensure_default_roles()
        existing = self.repo.get_user_by_email(payload.email)
        if existing is not None:
            raise AppException("EMAIL_EXISTS", "An account with this email already exists", 409)

        role = self.repo.get_role_by_name(ROLE_ENTREPRENEUR)
        if role is None:
            raise AppException("ROLE_MISSING", "Default role configuration missing", 500)

        rounds = 4 if self.settings.app_env == "test" else self.settings.bcrypt_rounds
        user = self.repo.create_user(
            full_name=payload.full_name.strip(),
            email=payload.email,
            phone=payload.phone.strip(),
            password_hash=hash_password(payload.password, rounds=rounds),
            state=payload.state.strip(),
            district=payload.district.strip(),
            preferred_language=payload.preferred_language.strip(),
            role=role,
        )
        self.repo.record_consent(
            user_id=user.id,
            consent_type="analytics",
            granted=payload.analytics_consent,
            ip_address=ip_address,
        )
        self.repo.log_audit(
            actor_user_id=user.id,
            action="USER_REGISTERED",
            resource_type="user",
            resource_id=str(user.id),
            detail=f"Registered role={role.name}",
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return self._issue_token_pair(user)

    def login(self, payload: LoginRequest, ip_address: str = "") -> TokenPairResponse:
        norm_email = str(payload.email).lower().strip()
        recent_failures = self.repo.count_recent_failed_logins(norm_email, window_minutes=5)
        if recent_failures >= 5:
            self.repo.log_audit(
                actor_user_id=None,
                action="LOGIN_LOCKED",
                resource_type="user",
                resource_id=norm_email,
                detail="Too many failed login attempts in 5 minutes",
                ip_address=ip_address,
                request_id=request_id_ctx.get("-"),
            )
            raise AppException(
                "ACCOUNT_LOCKED",
                "Too many failed login attempts. Wait 5 minutes before retrying.",
                429,
            )

        user = self.repo.get_user_by_email(norm_email)
        # Keep password verification timing consistent even when account does not exist
        dummy_hash = "$2b$04$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG"
        password_ok = (
            verify_password(payload.password, user.password_hash)
            if user is not None
            else verify_password(payload.password, dummy_hash) and False
        )
        if user is None or not password_ok:
            self.repo.log_audit(
                actor_user_id=user.id if user else None,
                action="LOGIN_FAILED",
                resource_type="user",
                resource_id=norm_email,
                detail="Invalid email or password",
                ip_address=ip_address,
                request_id=request_id_ctx.get("-"),
            )
            raise AppException("INVALID_CREDENTIALS", "Invalid email or password", 401)

        if not user.is_active:
            raise AppException("ACCOUNT_DISABLED", "This account is inactive", 403)

        self.repo.log_audit(
            actor_user_id=user.id,
            action="USER_LOGGED_IN",
            resource_type="user",
            resource_id=str(user.id),
            detail=f"email={norm_email}",
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return self._issue_token_pair(user)

    def refresh(self, raw_refresh_token: str, ip_address: str = "") -> TokenPairResponse:
        claims = decode_refresh_token(raw_refresh_token, self.settings)
        jti = claims["jti"]
        stored = self.repo.get_refresh_token_by_jti(jti)

        if stored is None or stored.token_hash != hash_token(raw_refresh_token):
            raise AppException("INVALID_REFRESH", "Refresh token not recognized", 401)

        # Reuse detection: if a revoked token is presented again, revoke the entire token family.
        if stored.revoked_at is not None:
            self.repo.revoke_token_family(stored.family_id)
            self.repo.log_audit(
                actor_user_id=stored.user_id,
                action="REFRESH_REUSE_DETECTED",
                resource_type="refresh_token",
                resource_id=stored.family_id,
                detail="Revoked token family after reuse attempt",
                ip_address=ip_address,
                request_id=request_id_ctx.get("-"),
            )
            raise AppException(
                "REFRESH_REUSED",
                "Refresh token has already been used; session revoked",
                401,
            )

        expires_at = stored.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            self.repo.revoke_refresh_token(stored)
            raise AppException("REFRESH_EXPIRED", "Refresh token has expired", 401)

        user = self.repo.get_user_by_id(stored.user_id)
        if user is None or not user.is_active:
            raise AppException("USER_INACTIVE", "User is unavailable", 401)

        new_pair = self._issue_token_pair(user, family_id=stored.family_id)
        new_claims = decode_refresh_token(new_pair.refresh_token, self.settings)
        self.repo.revoke_refresh_token(stored, replaced_by_jti=new_claims["jti"])
        return new_pair

    def logout(self, user: User, raw_refresh_token: str | None, ip_address: str = "") -> None:
        if raw_refresh_token:
            try:
                claims = decode_refresh_token(raw_refresh_token, self.settings)
                stored = self.repo.get_refresh_token_by_jti(claims["jti"])
                if stored and stored.user_id == user.id and stored.revoked_at is None:
                    self.repo.revoke_refresh_token(stored)
            except AppException:
                pass
        self.repo.log_audit(
            actor_user_id=user.id,
            action="USER_LOGGED_OUT",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )

    def get_me(self, user: User) -> MeResponse:
        consents = [ConsentResponse.model_validate(c) for c in self.repo.list_user_consents(user.id)]
        return MeResponse(user=to_user_profile(user), consents=consents)

    def update_me(self, user: User, payload: UserUpdateRequest, ip_address: str = "") -> UserProfileResponse:
        updated = self.repo.update_user_profile(
            user,
            full_name=payload.full_name,
            phone=payload.phone,
            state=payload.state,
            district=payload.district,
            preferred_language=payload.preferred_language,
        )
        self.repo.log_audit(
            actor_user_id=user.id,
            action="PROFILE_UPDATED",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return to_user_profile(updated)

    def record_consent(self, user: User, payload: ConsentRequest, ip_address: str = "") -> ConsentResponse:
        record = self.repo.record_consent(
            user_id=user.id,
            consent_type=payload.consent_type,
            granted=payload.granted,
            policy_version=payload.policy_version,
            ip_address=ip_address,
        )
        self.repo.log_audit(
            actor_user_id=user.id,
            action="CONSENT_RECORDED",
            resource_type="consent_record",
            resource_id=str(record.id),
            detail=f"{payload.consent_type}={payload.granted}",
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return ConsentResponse.model_validate(record)

    def list_users_admin(self) -> List[UserProfileResponse]:
        return [to_user_profile(u) for u in self.repo.list_users()]

    def update_user_role_admin(
        self,
        actor: User,
        target_user_id: uuid.UUID,
        role_name: str,
        ip_address: str = "",
    ) -> UserProfileResponse:
        self.repo.ensure_default_roles()
        target = self.repo.get_user_by_id(target_user_id)
        if target is None:
            raise AppException("USER_NOT_FOUND", "Target user not found", 404)
        role = self.repo.get_role_by_name(role_name)
        if role is None:
            raise AppException("INVALID_ROLE", f"Unknown role: {role_name}", 400)

        updated = self.repo.update_user_profile(target, role_id=role.id)
        self.repo.log_audit(
            actor_user_id=actor.id,
            action="USER_ROLE_CHANGED",
            resource_type="user",
            resource_id=str(target.id),
            detail=f"Updated role to {role.name}",
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return to_user_profile(updated)

    def list_audit_logs_admin(self) -> List[AuditLogResponse]:
        return [AuditLogResponse.model_validate(a) for a in self.repo.list_audit_logs()]
