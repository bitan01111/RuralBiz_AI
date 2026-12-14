"""Pydantic v2 schemas for hyperlocal opportunity intelligence and business plans."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field


class OpportunityQueryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    state: str = Field(min_length=2, max_length=80)
    district: str = Field(min_length=2, max_length=80)
    available_capital_inr: float = Field(ge=0)
    preferred_sector: str = Field(default="", max_length=100)
    local_resources: List[str] = Field(default_factory=list)


class EquipmentItem(BaseModel):
    item: str
    estimated_cost_inr: int


class RankedOpportunity(BaseModel):
    opportunity_id: str
    title: str
    sector: str
    fit_score: int
    min_capital_inr: int
    recommended_capital_inr: int
    capital_readiness_note: str
    estimated_monthly_revenue_inr: float
    estimated_monthly_profit_inr: float
    typical_margin_pct: float
    demand_drivers: str
    key_equipment: List[EquipmentItem]
    marketing_channels: List[str]


class OpportunityQueryResponse(BaseModel):
    state: str
    district: str
    available_capital_inr: float
    is_synthetic_benchmark: bool
    benchmark_notice: str
    opportunities: List[RankedOpportunity]


class BusinessPlanGenerateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: Optional[uuid.UUID] = None
    title: str = Field(min_length=2, max_length=180)
    business_category: str = Field(min_length=2, max_length=120)
    location: str = Field(min_length=2, max_length=180)
    state: str = Field(default="", max_length=80)
    district: str = Field(default="", max_length=80)
    initial_investment: float = Field(ge=0)
    monthly_revenue: float = Field(ge=0)
    monthly_expenses: float = Field(ge=0)
    challenges: str = Field(default="", max_length=500)
    goals: str = Field(default="", max_length=500)


class BusinessPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    business_id: Optional[uuid.UUID]
    title: str
    business_category: str
    location: str
    state: str
    district: str
    initial_investment: float
    estimated_monthly_revenue: float
    estimated_monthly_expenses: float
    estimated_monthly_profit: float
    payback_months: Optional[int]
    equipment_items: List[Dict[str, Any]]
    expense_breakdown: List[Dict[str, Any]]
    revenue_model: Dict[str, Any]
    marketing_strategy: Dict[str, Any]
    advisory_summary: Dict[str, Any]
    opportunity_scores: List[Dict[str, Any]]
    is_synthetic_benchmark: bool
    created_at: datetime
    updated_at: datetime
