"""Repositories for RBAC roles, users, refresh token rotation, consents, and audit logs."""

from datetime import datetime, timedelta, timezone
from typing import List, Optional
import uuid

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, joinedload

from app.core.security import ALL_ROLES
from app.models.auth import AuditLog, ConsentRecord, RefreshToken, Role, User

ROLE_DESCRIPTIONS = {
    "Entrepreneur": "Rural micro-entrepreneur owning business profiles, ledgers, and documents",
    "Advisor": "Rural business advisor reviewing assigned entrepreneur plans and risk metrics",
    "Document Verifier": "Authorized verifier reviewing compliance documents and audit trails",
    "Super Admin": "Platform administrator managing roles, system config, and audit logs",
}


class AuthRepository:
    """Data-access layer for identity, RBAC, token rotation, consent, and audit logs."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def ensure_default_roles(self) -> None:
        existing = {r.name for r in self.db.scalars(select(Role)).all()}
        created = False
        for role_name in ALL_ROLES:
            if role_name not in existing:
                self.db.add(Role(name=role_name, description=ROLE_DESCRIPTIONS.get(role_name, "")))
                created = True
        if created:
            self.db.commit()

    def get_role_by_name(self, name: str) -> Optional[Role]:
        return self.db.scalar(select(Role).where(Role.name == name))

    def get_user_by_email(self, email: str) -> Optional[User]:
        stmt = (
            select(User)
            .options(joinedload(User.role))
            .where(User.email == email.lower().strip())
        )
        return self.db.scalar(stmt)

    def get_user_by_id(self, user_id: uuid.UUID) -> Optional[User]:
        stmt = select(User).options(joinedload(User.role)).where(User.id == user_id)
        return self.db.scalar(stmt)

    def list_users(self, limit: int = 100) -> List[User]:
        stmt = select(User).options(joinedload(User.role)).order_by(User.created_at.desc()).limit(limit)
        return list(self.db.scalars(stmt).all())

    def create_user(
        self,
        *,
        full_name: str,
        email: str,
        phone: str,
        password_hash: str,
        state: str,
        district: str,
        preferred_language: str,
        role: Role,
    ) -> User:
        user = User(
            full_name=full_name,
            email=email.lower().strip(),
            phone=phone,
            password_hash=password_hash,
            state=state,
            district=district,
            preferred_language=preferred_language,
            role_id=role.id,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return self.get_user_by_id(user.id) or user

    def update_user_profile(
        self,
        user: User,
        *,
        full_name: Optional[str] = None,
        phone: Optional[str] = None,
        state: Optional[str] = None,
        district: Optional[str] = None,
        preferred_language: Optional[str] = None,
        onboarding_completed: Optional[bool] = None,
        role_id: Optional[uuid.UUID] = None,
    ) -> User:
        if full_name is not None:
            user.full_name = full_name
        if phone is not None:
            user.phone = phone
        if state is not None:
            user.state = state
        if district is not None:
            user.district = district
        if preferred_language is not None:
            user.preferred_language = preferred_language
        if onboarding_completed is not None:
            user.onboarding_completed = onboarding_completed
        if role_id is not None:
            user.role_id = role_id
        self.db.commit()
        return self.get_user_by_id(user.id) or user

    def store_refresh_token(
        self,
        *,
        user_id: uuid.UUID,
        token_jti: str,
        token_hash: str,
        family_id: str,
        expires_at: datetime,
    ) -> RefreshToken:
        record = RefreshToken(
            user_id=user_id,
            token_jti=token_jti,
            token_hash=token_hash,
            family_id=family_id,
            expires_at=expires_at,
        )
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def get_refresh_token_by_jti(self, jti: str) -> Optional[RefreshToken]:
        return self.db.scalar(select(RefreshToken).where(RefreshToken.token_jti == jti))

    def revoke_refresh_token(
        self,
        record: RefreshToken,
        replaced_by_jti: Optional[str] = None,
    ) -> None:
        record.revoked_at = datetime.now(timezone.utc)
        if replaced_by_jti is not None:
            record.replaced_by_jti = replaced_by_jti
        self.db.commit()

    def revoke_token_family(self, family_id: str) -> None:
        now = datetime.now(timezone.utc)
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.family_id == family_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        self.db.execute(stmt)
        self.db.commit()

    def record_consent(
        self,
        *,
        user_id: uuid.UUID,
        consent_type: str,
        granted: bool,
        policy_version: str = "v1.0",
        ip_address: str = "",
    ) -> ConsentRecord:
        record = ConsentRecord(
            user_id=user_id,
            consent_type=consent_type,
            granted=granted,
            policy_version=policy_version,
            ip_address=ip_address,
        )
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def list_user_consents(self, user_id: uuid.UUID) -> List[ConsentRecord]:
        stmt = (
            select(ConsentRecord)
            .where(ConsentRecord.user_id == user_id)
            .order_by(ConsentRecord.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def log_audit(
        self,
        *,
        actor_user_id: Optional[uuid.UUID],
        action: str,
        resource_type: str,
        resource_id: str = "",
        detail: str = "",
        ip_address: str = "",
        request_id: str = "-",
    ) -> AuditLog:
        entry = AuditLog(
            actor_user_id=actor_user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            detail=detail,
            ip_address=ip_address,
            request_id=request_id,
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def list_audit_logs(self, limit: int = 100) -> List[AuditLog]:
        stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_recent_failed_logins(self, email: str, window_minutes: int = 5) -> int:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
        norm_email = email.lower().strip()
        last_success = self.db.scalar(
            select(func.max(AuditLog.created_at)).where(
                AuditLog.action == "USER_LOGGED_IN",
                AuditLog.detail == f"email={norm_email}",
            )
        )
        effective_cutoff = cutoff
        if last_success is not None:
            ls = last_success if last_success.tzinfo else last_success.replace(tzinfo=timezone.utc)
            if ls > effective_cutoff:
                effective_cutoff = ls
        cnt = self.db.scalar(
            select(func.count(AuditLog.id)).where(
                AuditLog.action == "LOGIN_FAILED",
                AuditLog.resource_id == norm_email,
                AuditLog.created_at >= effective_cutoff,
            )
        )
        return int(cnt or 0)
