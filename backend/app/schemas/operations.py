"""Pydantic v2 schemas for Digital Twin simulations, What-If analysis, role dashboards, notifications & reports."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field


class DigitalTwinRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: uuid.UUID
    scenario_name: str = Field(default="What-If Growth Scenario", min_length=2, max_length=160)
    extra_investment_inr: float = Field(default=0.0, ge=0.0, le=5_000_000.0)
    price_change_pct: float = Field(default=0.0, ge=-50.0, le=100.0)
    expense_change_pct: float = Field(default=0.0, ge=-50.0, le=100.0)
    demand_change_pct: float = Field(default=10.0, ge=-60.0, le=150.0)
    subsidy_grant_inr: float = Field(default=0.0, ge=0.0, le=2_000_000.0)
    horizon_months: int = Field(default=6, ge=3, le=12)


class DigitalTwinMonthPoint(BaseModel):
    month_label: str
    baseline_profit: float
    simulated_revenue: float
    simulated_expenses: float
    simulated_profit: float
    cumulative_cash: float


class PlannedVsActualComparison(BaseModel):
    planned_monthly_revenue: float
    actual_monthly_revenue: float
    revenue_variance_pct: float
    planned_monthly_profit: float
    actual_monthly_profit: float
    profit_variance_pct: float
    status_label: str


class DigitalTwinResponse(BaseModel):
    id: uuid.UUID
    business_id: uuid.UUID
    scenario_name: str
    baseline_monthly_revenue: float
    baseline_monthly_expenses: float
    baseline_monthly_profit: float
    simulated_monthly_revenue: float
    simulated_monthly_expenses: float
    simulated_monthly_profit: float
    monthly_profit_delta: float
    break_even_months: Optional[int]
    projected_series: List[DigitalTwinMonthPoint]
    planned_vs_actual: PlannedVsActualComparison
    growth_recommendations: List[str]
    is_synthetic_simulation: bool
    created_at: datetime


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    category: str
    severity: str
    title: str
    message: str
    action_url: str
    is_read: bool
    created_at: datetime


class DashboardRoleOverviewResponse(BaseModel):
    role: str
    headline: str
    metrics: Dict[str, Any]
    recent_alerts: List[NotificationResponse]
    portfolio_items: List[Dict[str, Any]]
