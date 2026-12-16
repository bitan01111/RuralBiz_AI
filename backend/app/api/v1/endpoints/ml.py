"""Trainable ML endpoints for forecasting, risk classification, segmentation, and registry."""

from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.core.security import ROLE_SUPER_ADMIN
from app.models.auth import User
from app.schemas.finance_ml import (
    ForecastRequest,
    ForecastResponse,
    ModelRegistryItemResponse,
    RiskAssessmentResponse,
    RiskPredictionRequest,
    SuccessAndSegmentRequest,
    SuccessAndSegmentResponse,
)
from app.services.ml_service import MLService

router = APIRouter(prefix="/ml", tags=["ML Models & Forecasting"])


@router.post("/train", response_model=List[ModelRegistryItemResponse])
def train_all_platform_models(
    version: str = Query(default="v1.0.0", min_length=2, max_length=32),
    _: User = Depends(require_roles(ROLE_SUPER_ADMIN)),
    db: Session = Depends(get_db),
) -> List[ModelRegistryItemResponse]:
    """Train all synthetic benchmark ML models and update the active model registry."""
    return MLService(db).train_and_register_all(version=version)


@router.get("/models", response_model=List[ModelRegistryItemResponse])
def list_registered_models(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ModelRegistryItemResponse]:
    """List active registered ML models with held-out metrics, EDA summary, and model comparisons."""
    return MLService(db).list_models()


@router.post("/forecast", response_model=ForecastResponse)
def generate_financial_forecast(
    payload: ForecastRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ForecastResponse:
    """Run multi-month revenue/expense/cashflow forecasting with cash shortage alerts."""
    return MLService(db).run_forecast(current_user, payload)


@router.post("/risk", response_model=RiskAssessmentResponse)
def assess_business_risk(
    payload: RiskPredictionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RiskAssessmentResponse:
    """Classify business financial, operational, and market risk with explainable drivers."""
    return MLService(db).run_risk_assessment(current_user, payload)


@router.post("/segment-and-success", response_model=SuccessAndSegmentResponse)
def predict_success_and_segment(
    payload: SuccessAndSegmentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SuccessAndSegmentResponse:
    """Predict business success probability and K-Means micro-enterprise peer segment."""
    return MLService(db).run_success_and_segment(current_user, payload)
