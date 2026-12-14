"""Hyperlocal opportunity intelligence and business plan endpoints."""

from typing import List
import uuid

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.advisory import (
    BusinessPlanGenerateRequest,
    BusinessPlanResponse,
    OpportunityQueryRequest,
    OpportunityQueryResponse,
)
from app.services.advisory_service import AdvisoryService

router = APIRouter(prefix="/advisory", tags=["Business Advisory & Plans"])


@router.post("/opportunities", response_model=OpportunityQueryResponse)
def discover_opportunities(
    payload: OpportunityQueryRequest,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OpportunityQueryResponse:
    return AdvisoryService(db).query_opportunities(payload)


@router.post(
    "/business-plans",
    response_model=BusinessPlanResponse,
    status_code=status.HTTP_201_CREATED,
)
def generate_business_plan(
    payload: BusinessPlanGenerateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessPlanResponse:
    ip = request.client.host if request.client else ""
    return AdvisoryService(db).generate_and_save_plan(current_user, payload, ip_address=ip)


@router.get("/business-plans", response_model=List[BusinessPlanResponse])
def list_business_plans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[BusinessPlanResponse]:
    return AdvisoryService(db).list_plans(current_user)


@router.get("/business-plans/{plan_id}", response_model=BusinessPlanResponse)
def get_business_plan(
    plan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessPlanResponse:
    return AdvisoryService(db).get_plan(current_user, plan_id)


@router.delete("/business-plans/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_business_plan(
    plan_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    ip = request.client.host if request.client else ""
    AdvisoryService(db).delete_plan(current_user, plan_id, ip_address=ip)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
