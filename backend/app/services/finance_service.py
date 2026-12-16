"""Financial ledger, transaction management, and automatic anomaly scoring service."""

from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
import sys
from typing import Dict, List
import uuid

from sqlalchemy.orm import Session

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.append(str(_REPO_ROOT))

from ai_engine.anomaly_detection.trainer import score_transaction_anomaly  # noqa: E402
from app.core.exceptions import AppException  # noqa: E402
from app.core.logging import request_id_ctx  # noqa: E402
from app.core.security import ROLE_ADVISOR, ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN  # noqa: E402
from app.models.auth import User  # noqa: E402
from app.models.business import Business  # noqa: E402
from app.repositories.auth_repository import AuthRepository  # noqa: E402
from app.repositories.business_repository import BusinessRepository  # noqa: E402
from app.repositories.finance_repository import FinanceRepository, MLRepository  # noqa: E402
from app.schemas.finance_ml import (  # noqa: E402
    FinanceSummaryResponse,
    FinancialRecordCreateRequest,
    FinancialRecordResponse,
    TransactionCreateRequest,
    TransactionResponse,
)


class FinanceService:
    """Manages business income, expenses, monthly ledgers, and anomaly flagging."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.fin_repo = FinanceRepository(db)
        self.ml_repo = MLRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)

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
        raise AppException("FORBIDDEN", "You do not have access to this business ledger", 403)

    def record_transaction(
        self,
        user: User,
        payload: TransactionCreateRequest,
        ip_address: str = "",
    ) -> TransactionResponse:
        business = self._verify_business_access(user, payload.business_id, write=True)
        occurred = payload.occurred_at or datetime.now(timezone.utc)
        off_hours = 1 if (occurred.hour < 5 or occurred.hour >= 23) else 0

        existing_txs = self.fin_repo.list_transactions_by_business(business.id, limit=100)
        same_cat = [t.amount for t in existing_txs if t.category.lower() == payload.category.lower()]
        cat_avg = (sum(same_cat) / len(same_cat)) if same_cat else max(8000.0, business.monthly_revenue * 0.14)

        anomaly = score_transaction_anomaly(
            amount=payload.amount,
            monthly_revenue=max(business.monthly_revenue, 50000.0),
            transaction_type=payload.transaction_type,
            off_hours_flag=off_hours,
            category_avg_amount=cat_avg,
        )

        tx = self.fin_repo.create_transaction(
            business_id=business.id,
            owner_id=business.owner_id,
            transaction_type=payload.transaction_type,
            category=payload.category.strip(),
            amount=payload.amount,
            occurred_at=occurred,
            payment_mode=payload.payment_mode.strip(),
            counterparty=payload.counterparty.strip(),
            description=payload.description.strip(),
            is_anomaly=anomaly["is_anomaly"],
            anomaly_score=anomaly["anomaly_score"],
            anomaly_reason=anomaly["anomaly_reason"],
        )

        self.ml_repo.log_prediction(
            model_name="anomaly_detection",
            business_id=business.id,
            owner_id=user.id,
            confidence_or_score=anomaly["anomaly_score"],
            input_payload={"amount": payload.amount, "category": payload.category},
            prediction_output={"is_anomaly": anomaly["is_anomaly"], "score": anomaly["anomaly_score"]},
            explanation={"reason": anomaly["anomaly_reason"]},
        )

        self.auth_repo.log_audit(
            actor_user_id=user.id,
            action="TRANSACTION_RECORDED",
            resource_type="transaction",
            resource_id=str(tx.id),
            detail=f"{tx.transaction_type}:{tx.amount} anomaly={tx.is_anomaly}",
            ip_address=ip_address,
            request_id=request_id_ctx.get("-"),
        )
        return TransactionResponse.model_validate(tx)

    def list_transactions(self, user: User, business_id: uuid.UUID) -> List[TransactionResponse]:
        self._verify_business_access(user, business_id, write=False)
        rows = self.fin_repo.list_transactions_by_business(business_id)
        return [TransactionResponse.model_validate(r) for r in rows]

    def delete_transaction(self, user: User, tx_id: uuid.UUID) -> None:
        tx = self.fin_repo.get_transaction(tx_id)
        if tx is None:
            raise AppException("TRANSACTION_NOT_FOUND", "Transaction not found", 404)
        self._verify_business_access(user, tx.business_id, write=True)
        self.fin_repo.delete_transaction(tx)

    def upsert_financial_record(
        self,
        user: User,
        payload: FinancialRecordCreateRequest,
    ) -> FinancialRecordResponse:
        business = self._verify_business_access(user, payload.business_id, write=True)
        rec = self.fin_repo.create_or_update_record(
            business_id=business.id,
            owner_id=business.owner_id,
            period_month=payload.period_month,
            total_revenue=payload.total_revenue,
            total_expenses=payload.total_expenses,
            cash_balance=payload.cash_balance,
            notes=payload.notes.strip(),
        )
        return FinancialRecordResponse.model_validate(rec)

    def get_summary(self, user: User, business_id: uuid.UUID) -> FinanceSummaryResponse:
        self._verify_business_access(user, business_id, write=False)
        txs = self.fin_repo.list_transactions_by_business(business_id, limit=500)
        records = self.fin_repo.list_records_by_business(business_id)

        total_income = sum(t.amount for t in txs if t.transaction_type == "income")
        total_expenses = sum(t.amount for t in txs if t.transaction_type == "expense")
        anomaly_count = sum(1 for t in txs if t.is_anomaly)

        by_cat: Dict[str, float] = defaultdict(float)
        for t in txs:
            if t.transaction_type == "expense":
                by_cat[t.category] += t.amount

        expense_by_category = [
            {"category": cat, "amount": round(amt, 2)}
            for cat, amt in sorted(by_cat.items(), key=lambda x: x[1], reverse=True)
        ]

        return FinanceSummaryResponse(
            business_id=business_id,
            total_income=round(total_income, 2),
            total_expenses=round(total_expenses, 2),
            net_cashflow=round(total_income - total_expenses, 2),
            transaction_count=len(txs),
            anomaly_count=anomaly_count,
            expense_by_category=expense_by_category,
            monthly_records=[FinancialRecordResponse.model_validate(r) for r in records],
        )
