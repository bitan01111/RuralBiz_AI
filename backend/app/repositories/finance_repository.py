"""Repositories for financial_records, transactions, forecasts, risk_assessments, and ML registry."""

from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.finance import FinancialRecord, Transaction
from app.models.ml import Forecast, ModelPrediction, ModelRegistry, RiskAssessment


class FinanceRepository:
    """Data-access layer for transactions and monthly financial records."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create_transaction(
        self,
        *,
        business_id: uuid.UUID,
        owner_id: uuid.UUID,
        transaction_type: str,
        category: str,
        amount: float,
        occurred_at: Any,
        payment_mode: str,
        counterparty: str,
        description: str,
        is_anomaly: bool,
        anomaly_score: float,
        anomaly_reason: str,
    ) -> Transaction:
        tx = Transaction(
            business_id=business_id,
            owner_id=owner_id,
            transaction_type=transaction_type,
            category=category,
            amount=amount,
            occurred_at=occurred_at,
            payment_mode=payment_mode,
            counterparty=counterparty,
            description=description,
            is_anomaly=is_anomaly,
            anomaly_score=anomaly_score,
            anomaly_reason=anomaly_reason,
        )
        self.db.add(tx)
        self.db.commit()
        self.db.refresh(tx)
        return tx

    def list_transactions_by_business(
        self, business_id: uuid.UUID, limit: int = 200
    ) -> List[Transaction]:
        stmt = (
            select(Transaction)
            .where(Transaction.business_id == business_id)
            .order_by(Transaction.occurred_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def get_transaction(self, tx_id: uuid.UUID) -> Optional[Transaction]:
        return self.db.scalar(select(Transaction).where(Transaction.id == tx_id))

    def delete_transaction(self, tx: Transaction) -> None:
        self.db.delete(tx)
        self.db.commit()

    def create_or_update_record(
        self,
        *,
        business_id: uuid.UUID,
        owner_id: uuid.UUID,
        period_month: str,
        total_revenue: float,
        total_expenses: float,
        cash_balance: float,
        notes: str,
    ) -> FinancialRecord:
        existing = self.db.scalar(
            select(FinancialRecord).where(
                FinancialRecord.business_id == business_id,
                FinancialRecord.period_month == period_month,
            )
        )
        net_profit = round(total_revenue - total_expenses, 2)
        if existing is not None:
            existing.total_revenue = total_revenue
            existing.total_expenses = total_expenses
            existing.net_profit = net_profit
            existing.cash_balance = cash_balance
            existing.notes = notes
            self.db.commit()
            self.db.refresh(existing)
            return existing

        rec = FinancialRecord(
            business_id=business_id,
            owner_id=owner_id,
            period_month=period_month,
            total_revenue=total_revenue,
            total_expenses=total_expenses,
            net_profit=net_profit,
            cash_balance=cash_balance,
            notes=notes,
            is_synthetic=False,
        )
        self.db.add(rec)
        self.db.commit()
        self.db.refresh(rec)
        return rec

    def list_records_by_business(self, business_id: uuid.UUID) -> List[FinancialRecord]:
        stmt = (
            select(FinancialRecord)
            .where(FinancialRecord.business_id == business_id)
            .order_by(FinancialRecord.period_month.asc())
        )
        return list(self.db.scalars(stmt).all())


class MLRepository:
    """Data-access layer for forecasts, risk assessments, model registry, and prediction logs."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def save_forecast(
        self,
        *,
        business_id: uuid.UUID,
        owner_id: uuid.UUID,
        forecast_data: Dict[str, Any],
    ) -> Forecast:
        rec = Forecast(
            business_id=business_id,
            owner_id=owner_id,
            model_version=forecast_data["model_version"],
            horizon_months=forecast_data["horizon_months"],
            predicted_series=forecast_data["predicted_series"],
            cash_shortage_alert=forecast_data["cash_shortage_alert"],
            shortage_months=forecast_data["shortage_months"],
            metrics=forecast_data["metrics"],
            is_synthetic_model=forecast_data["is_synthetic_model"],
        )
        self.db.add(rec)
        self.db.commit()
        self.db.refresh(rec)
        return rec

    def list_forecasts_by_business(self, business_id: uuid.UUID) -> List[Forecast]:
        stmt = (
            select(Forecast)
            .where(Forecast.business_id == business_id)
            .order_by(Forecast.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def save_risk_assessment(
        self,
        *,
        business_id: uuid.UUID,
        owner_id: uuid.UUID,
        risk_data: Dict[str, Any],
    ) -> RiskAssessment:
        rec = RiskAssessment(
            business_id=business_id,
            owner_id=owner_id,
            model_version=risk_data["model_version"],
            overall_score=risk_data["overall_score"],
            risk_category=risk_data["risk_category"],
            financial_risk=risk_data["financial_risk"],
            operational_risk=risk_data["operational_risk"],
            market_risk=risk_data["market_risk"],
            top_drivers=risk_data["top_drivers"],
            early_warnings=risk_data["early_warnings"],
            mitigations=risk_data["mitigations"],
            is_synthetic_model=risk_data["is_synthetic_model"],
        )
        self.db.add(rec)
        self.db.commit()
        self.db.refresh(rec)
        return rec

    def list_risks_by_business(self, business_id: uuid.UUID) -> List[RiskAssessment]:
        stmt = (
            select(RiskAssessment)
            .where(RiskAssessment.business_id == business_id)
            .order_by(RiskAssessment.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def upsert_model_registry(self, card: Dict[str, Any]) -> ModelRegistry:
        self.db.execute(
            update(ModelRegistry)
            .where(ModelRegistry.model_name == card["model_name"])
            .values(is_active=False)
        )
        entry = ModelRegistry(
            model_name=card["model_name"],
            model_version=card["model_version"],
            algorithm=card["algorithm"],
            task_type=card["task_type"],
            metrics=card["metrics"],
            feature_names=card["feature_names"],
            eda_summary=card["eda_summary"],
            comparison_results=card.get("comparison_results", []),
            artifact_path=card.get("artifact_path", ""),
            is_synthetic_training_data=card.get("is_synthetic_training_data", True),
            is_active=True,
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def list_active_models(self) -> List[ModelRegistry]:
        stmt = (
            select(ModelRegistry)
            .where(ModelRegistry.is_active.is_(True))
            .order_by(ModelRegistry.model_name.asc())
        )
        return list(self.db.scalars(stmt).all())

    def log_prediction(
        self,
        *,
        model_name: str,
        business_id: Optional[uuid.UUID],
        owner_id: Optional[uuid.UUID],
        confidence_or_score: Optional[float],
        input_payload: Dict[str, Any],
        prediction_output: Dict[str, Any],
        explanation: Dict[str, Any],
        model_registry_id: Optional[uuid.UUID] = None,
    ) -> ModelPrediction:
        rec = ModelPrediction(
            model_registry_id=model_registry_id,
            business_id=business_id,
            owner_id=owner_id,
            model_name=model_name,
            confidence_or_score=confidence_or_score,
            input_payload=input_payload,
            prediction_output=prediction_output,
            explanation=explanation,
            is_synthetic_model=True,
        )
        self.db.add(rec)
        self.db.commit()
        self.db.refresh(rec)
        return rec
