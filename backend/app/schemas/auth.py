"""Pydantic v2 schemas for authentication, tokens, RBAC, consents, and audit logs."""

from datetime import datetime
from typing import List, Optional
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(default="", max_length=30)
    password: str = Field(min_length=8, max_length=128)
    state: str = Field(default="", max_length=80)
    district: str = Field(default="", max_length=80)
    preferred_language: str = Field(default="English", max_length=30)
    analytics_consent: bool = True


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshTokenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refresh_token: str = Field(min_length=10)


class LogoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refresh_token: Optional[str] = None


class UserUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    state: Optional[str] = Field(default=None, max_length=80)
    district: Optional[str] = Field(default=None, max_length=80)
    preferred_language: Optional[str] = Field(default=None, max_length=30)


class ConsentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    consent_type: str = Field(min_length=2, max_length=60)
    granted: bool
    policy_version: str = Field(default="v1.0", max_length=30)


class RoleUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role_name: str = Field(min_length=2, max_length=50)


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: EmailStr
    phone: str
    state: str
    district: str
    preferred_language: str
    role: str
    is_active: bool
    onboarding_completed: bool
    created_at: datetime


class TokenPairResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfileResponse


class ConsentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    consent_type: str
    granted: bool
    policy_version: str
    created_at: datetime


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    actor_user_id: Optional[uuid.UUID]
    action: str
    resource_type: str
    resource_id: str
    detail: str
    request_id: str
    created_at: datetime


class MessageResponse(BaseModel):
    message: str


class MeResponse(BaseModel):
    user: UserProfileResponse
    consents: List[ConsentResponse]
