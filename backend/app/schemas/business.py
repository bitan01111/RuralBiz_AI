"""Pydantic v2 schemas for onboarding and business profiles."""

from datetime import datetime
from typing import List, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.auth import UserProfileResponse


class BusinessCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=160)
    category: str = Field(min_length=2, max_length=100)
    business_type: str = Field(default="Sole Proprietorship", max_length=80)
    location: str = Field(min_length=2, max_length=160)
    state: str = Field(default="", max_length=80)
    district: str = Field(default="", max_length=80)
    years_of_operation: str = Field(default="1-3 years", max_length=40)
    initial_investment: float = Field(default=0.0, ge=0)
    monthly_revenue: float = Field(default=0.0, ge=0)
    monthly_expenses: float = Field(default=0.0, ge=0)
    employees: int = Field(default=1, ge=1, le=10000)
    goals: List[str] = Field(default_factory=list)
    is_primary: bool = True


class BusinessUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[str] = Field(default=None, min_length=2, max_length=100)
    business_type: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = Field(default=None, min_length=2, max_length=160)
    state: Optional[str] = Field(default=None, max_length=80)
    district: Optional[str] = Field(default=None, max_length=80)
    years_of_operation: Optional[str] = Field(default=None, max_length=40)
    initial_investment: Optional[float] = Field(default=None, ge=0)
    monthly_revenue: Optional[float] = Field(default=None, ge=0)
    monthly_expenses: Optional[float] = Field(default=None, ge=0)
    employees: Optional[int] = Field(default=None, ge=1, le=10000)
    goals: Optional[List[str]] = None


class BusinessResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    category: str
    business_type: str
    location: str
    state: str
    district: str
    years_of_operation: str
    initial_investment: float
    monthly_revenue: float
    monthly_expenses: float
    employees: int
    goals: List[str]
    is_primary: bool
    created_at: datetime
    updated_at: datetime


class OnboardingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(default="", max_length=30)
    state: str = Field(default="", max_length=80)
    district: str = Field(default="", max_length=80)
    preferred_language: str = Field(default="English", max_length=30)

    business_name: str = Field(min_length=2, max_length=160)
    business_category: str = Field(min_length=2, max_length=100)
    business_type: str = Field(default="Sole Proprietorship", max_length=80)
    business_location: str = Field(min_length=2, max_length=160)
    years_of_operation: str = Field(default="1-3 years", max_length=40)

    initial_investment: float = Field(default=0.0, ge=0)
    monthly_revenue: float = Field(default=0.0, ge=0)
    monthly_expenses: float = Field(default=0.0, ge=0)
    employees: int = Field(default=1, ge=1, le=10000)
    goals: List[str] = Field(default_factory=list)


class OnboardingResponse(BaseModel):
    user: UserProfileResponse
    business: BusinessResponse
