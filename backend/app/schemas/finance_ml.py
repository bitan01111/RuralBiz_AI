"""Pydantic v2 schemas for financial management, transactions, ML forecasting, risk, and registry."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field


class TransactionCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: uuid.UUID
    transaction_type: Literal["income", "expense"]
    category: str = Field(min_length=2, max_length=80)
    amount: float = Field(gt=0)
    payment_mode: str = Field(default="UPI", max_length=40)
    counterparty: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=255)
    occurred_at: Optional[datetime] = None


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_id: uuid.UUID
    owner_id: uuid.UUID
    transaction_type: str
    category: str
    amount: float
    occurred_at: datetime
    payment_mode: str
    counterparty: str
    description: str
    is_anomaly: bool
    anomaly_score: Optional[float]
    anomaly_reason: str
    created_at: datetime


class FinancialRecordCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: uuid.UUID
    period_month: str = Field(pattern=r"^\d{4}-\d{2}$")
    total_revenue: float = Field(ge=0)
    total_expenses: float = Field(ge=0)
    cash_balance: float = 0.0
    notes: str = Field(default="", max_length=500)


class FinancialRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_id: uuid.UUID
    owner_id: uuid.UUID
    period_month: str
    total_revenue: float
    total_expenses: float
    net_profit: float
    cash_balance: float
    notes: str
    is_synthetic: bool
    created_at: datetime


class FinanceSummaryResponse(BaseModel):
    business_id: uuid.UUID
    total_income: float
    total_expenses: float
    net_cashflow: float
    transaction_count: int
    anomaly_count: int
    expense_by_category: List[Dict[str, Any]]
    monthly_records: List[FinancialRecordResponse]


class ForecastRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: uuid.UUID
    horizon_months: int = Field(default=6, ge=1, le=24)
    starting_cash_balance: float = 50000.0
    historical_revenues: Optional[List[float]] = None
    historical_expenses: Optional[List[float]] = None


class ForecastResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_id: uuid.UUID
    model_version: str
    horizon_months: int
    predicted_series: List[Dict[str, Any]]
    cash_shortage_alert: bool
    shortage_months: List[str]
    metrics: Dict[str, Any]
    is_synthetic_model: bool
    created_at: datetime


class RiskPredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: uuid.UUID
    monthly_revenue: float = Field(ge=0)
    monthly_expenses: float = Field(ge=0)
    existing_loans: float = Field(default=0.0, ge=0)
    outstanding_payments: float = Field(default=0.0, ge=0)
    stability: Literal["High", "Moderate", "Low"] = "Moderate"
    market_demand: Literal["Strong", "Steady", "Weak"] = "Steady"
    customer_dependency: Literal["Low", "Balanced", "Concentrated"] = "Balanced"
    years_numeric: float = Field(default=3.0, ge=0.1, le=60.0)


class RiskAssessmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_id: uuid.UUID
    model_version: str
    overall_score: int
    risk_category: str
    financial_risk: int
    operational_risk: int
    market_risk: int
    top_drivers: List[Dict[str, Any]]
    early_warnings: List[str]
    mitigations: List[str]
    is_synthetic_model: bool
    created_at: datetime


class SuccessAndSegmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: Optional[uuid.UUID] = None
    initial_investment: float = Field(ge=0)
    monthly_revenue: float = Field(ge=0)
    monthly_expenses: float = Field(ge=0)
    employees: int = Field(default=2, ge=1)
    years_numeric: float = Field(default=3.0, ge=0.1)
    digital_upi_share: float = Field(default=0.4, ge=0.0, le=1.0)
    seasonality_index: float = Field(default=1.0, ge=0.5, le=2.0)


class SuccessAndSegmentResponse(BaseModel):
    success_probability: float
    success_tier: str
    segment_id: int
    segment_label: str
    feature_importance: Dict[str, float]
    model_versions: Dict[str, str]
    is_synthetic_model: bool


class ModelRegistryItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    model_name: str
    model_version: str
    algorithm: str
    task_type: str
    metrics: Dict[str, Any]
    feature_names: List[str]
    eda_summary: Dict[str, Any]
    comparison_results: List[Dict[str, Any]]
    is_synthetic_training_data: bool
    is_active: bool
    created_at: datetime
