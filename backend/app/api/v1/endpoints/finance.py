"""Financial ledger, transaction management, and anomaly detection endpoints."""

from typing import List
import uuid

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.finance_ml import (
    FinanceSummaryResponse,
    FinancialRecordCreateRequest,
    FinancialRecordResponse,
    TransactionCreateRequest,
    TransactionResponse,
)
from app.services.finance_service import FinanceService

router = APIRouter(prefix="/finance", tags=["Financial Ledger & Anomaly Detection"])


@router.post(
    "/transactions",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_transaction(
    payload: TransactionCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionResponse:
    """Create a transaction and score it automatically with the Isolation Forest model."""
    ip = request.client.host if request.client else ""
    return FinanceService(db).record_transaction(current_user, payload, ip_address=ip)


@router.get("/transactions", response_model=List[TransactionResponse])
def list_transactions(
    business_id: uuid.UUID = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TransactionResponse]:
    """List recorded income and expense transactions for a business."""
    return FinanceService(db).list_transactions(current_user, business_id)


@router.delete("/transactions/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    tx_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete an individual transaction owned by the current user or Super Admin."""
    FinanceService(db).delete_transaction(current_user, tx_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/records",
    response_model=FinancialRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def upsert_financial_record(
    payload: FinancialRecordCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FinancialRecordResponse:
    """Create or update a monthly financial ledger record for a business."""
    return FinanceService(db).upsert_financial_record(current_user, payload)


@router.get("/summary", response_model=FinanceSummaryResponse)
def get_finance_summary(
    business_id: uuid.UUID = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FinanceSummaryResponse:
    """Aggregate income, expenses, net cashflow, anomalies, and monthly ledger series."""
    return FinanceService(db).get_summary(current_user, business_id)
