"""ML model training, registry management, forecasting, risk, and segmentation service."""

from pathlib import Path
import sys
from typing import List
import uuid

from sqlalchemy.orm import Session

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.append(str(_REPO_ROOT))

from ai_engine.business_prediction.trainer import predict_business_success_and_segment  # noqa: E402
from ai_engine.evaluation.train_all import ensure_all_models_trained, train_all_models  # noqa: E402
from ai_engine.financial_forecasting.trainer import forecast_financial_series  # noqa: E402
from ai_engine.risk_detection.trainer import predict_business_risk  # noqa: E402
from app.core.exceptions import AppException  # noqa: E402
from app.core.security import ROLE_ADVISOR, ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN  # noqa: E402
from app.models.auth import User  # noqa: E402
from app.models.business import Business  # noqa: E402
from app.repositories.business_repository import BusinessRepository  # noqa: E402
from app.repositories.finance_repository import FinanceRepository, MLRepository  # noqa: E402
from app.schemas.finance_ml import (  # noqa: E402
    ForecastRequest,
    ForecastResponse,
    ModelRegistryItemResponse,
    RiskAssessmentResponse,
    RiskPredictionRequest,
    SuccessAndSegmentRequest,
    SuccessAndSegmentResponse,
)


class MLService:
    """Orchestrates trainable ML models and persists predictions + registry metadata."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.ml_repo = MLRepository(db)
        self.fin_repo = FinanceRepository(db)
        self.biz_repo = BusinessRepository(db)

    def _role_name(self, user: User) -> str:
        return user.role.name if user.role else ROLE_ENTREPRENEUR

    def _verify_business_access(self, user: User, business_id: uuid.UUID, write: bool = False) -> Business:
        business = self.biz_repo.get_by_id(business_id)
        if business is None:
            raise AppException("BUSINESS_NOT_FOUND", "Business not found", 404)
        role = self._role_name(user)
        if role == ROLE_SUPER_ADMIN:
            return business
        if not write and role == ROLE_ADVISOR:
            return business
        if role == ROLE_ENTREPRENEUR and business.owner_id == user.id:
            return business
        raise AppException("FORBIDDEN", "You do not have access to this business", 403)

    def train_and_register_all(self, version: str = "v1.0.0") -> List[ModelRegistryItemResponse]:
        cards = train_all_models(version=version)
        registered = [self.ml_repo.upsert_model_registry(c) for c in cards]
        return [ModelRegistryItemResponse.model_validate(m) for m in registered]

    def list_models(self) -> List[ModelRegistryItemResponse]:
        existing = self.ml_repo.list_active_models()
        if existing:
            return [ModelRegistryItemResponse.model_validate(m) for m in existing]
        cards = ensure_all_models_trained()
        registered = [self.ml_repo.upsert_model_registry(c) for c in cards]
        return [ModelRegistryItemResponse.model_validate(m) for m in registered]

    def run_forecast(self, user: User, payload: ForecastRequest) -> ForecastResponse:
        business = self._verify_business_access(user, payload.business_id, write=True)
        records = self.fin_repo.list_records_by_business(business.id)

        revs = payload.historical_revenues or [r.total_revenue for r in records]
        exps = payload.historical_expenses or [r.total_expenses for r in records]
        if not revs:
            revs = [max(25000.0, business.monthly_revenue or 100000.0)]
        if not exps:
            exps = [max(15000.0, business.monthly_expenses or 75000.0)]

        result = forecast_financial_series(
            historical_revenues=revs,
            historical_expenses=exps,
            starting_cash_balance=payload.starting_cash_balance,
            horizon_months=payload.horizon_months,
        )
        saved = self.ml_repo.save_forecast(
            business_id=business.id,
            owner_id=business.owner_id,
            forecast_data=result,
        )
        self.ml_repo.log_prediction(
            model_name="financial_forecasting",
            business_id=business.id,
            owner_id=user.id,
            confidence_or_score=result["metrics"].get("r2"),
            input_payload={"horizon_months": payload.horizon_months},
            prediction_output={"cash_shortage_alert": result["cash_shortage_alert"]},
            explanation={"shortage_months": result["shortage_months"]},
        )
        return ForecastResponse.model_validate(saved)

    def run_risk_assessment(self, user: User, payload: RiskPredictionRequest) -> RiskAssessmentResponse:
        business = self._verify_business_access(user, payload.business_id, write=True)
        result = predict_business_risk(
            monthly_revenue=payload.monthly_revenue,
            monthly_expenses=payload.monthly_expenses,
            existing_loans=payload.existing_loans,
            outstanding_payments=payload.outstanding_payments,
            stability=payload.stability,
            market_demand=payload.market_demand,
            customer_dependency=payload.customer_dependency,
            years_numeric=payload.years_numeric,
        )
        saved = self.ml_repo.save_risk_assessment(
            business_id=business.id,
            owner_id=business.owner_id,
            risk_data=result,
        )
        self.ml_repo.log_prediction(
            model_name="risk_classification",
            business_id=business.id,
            owner_id=user.id,
            confidence_or_score=float(result["overall_score"]),
            input_payload={"monthly_revenue": payload.monthly_revenue, "monthly_expenses": payload.monthly_expenses},
            prediction_output={"risk_category": result["risk_category"], "score": result["overall_score"]},
            explanation={"top_drivers": result["top_drivers"]},
        )
        return RiskAssessmentResponse.model_validate(saved)

    def run_success_and_segment(
        self,
        user: User,
        payload: SuccessAndSegmentRequest,
    ) -> SuccessAndSegmentResponse:
        if payload.business_id is not None:
            self._verify_business_access(user, payload.business_id, write=False)

        result = predict_business_success_and_segment(
            {
                "initial_investment": payload.initial_investment,
                "monthly_revenue": payload.monthly_revenue,
                "monthly_expenses": payload.monthly_expenses,
                "employees": float(payload.employees),
                "years_numeric": payload.years_numeric,
                "digital_upi_share": payload.digital_upi_share,
                "seasonality_index": payload.seasonality_index,
            }
        )
        self.ml_repo.log_prediction(
            model_name="business_success",
            business_id=payload.business_id,
            owner_id=user.id,
            confidence_or_score=result["success_probability"],
            input_payload={"monthly_revenue": payload.monthly_revenue},
            prediction_output={
                "success_tier": result["success_tier"],
                "segment_label": result["segment_label"],
            },
            explanation={"feature_importance": result["feature_importance"]},
        )
        return SuccessAndSegmentResponse.model_validate(result)
