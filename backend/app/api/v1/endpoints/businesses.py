"""Business profile CRUD endpoints with ownership & RBAC checks."""

from typing import List
import uuid

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.business import (
    BusinessCreateRequest,
    BusinessResponse,
    BusinessUpdateRequest,
)
from app.services.business_service import BusinessService

router = APIRouter(prefix="/businesses", tags=["Businesses"])


@router.get("", response_model=List[BusinessResponse])
def list_businesses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[BusinessResponse]:
    return BusinessService(db).list_businesses(current_user)


@router.post("", response_model=BusinessResponse, status_code=status.HTTP_201_CREATED)
def create_business(
    payload: BusinessCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessResponse:
    ip = request.client.host if request.client else ""
    return BusinessService(db).create_business(current_user, payload, ip_address=ip)


@router.get("/{business_id}", response_model=BusinessResponse)
def get_business(
    business_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessResponse:
    return BusinessService(db).get_business(current_user, business_id)


@router.patch("/{business_id}", response_model=BusinessResponse)
def update_business(
    business_id: uuid.UUID,
    payload: BusinessUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessResponse:
    ip = request.client.host if request.client else ""
    return BusinessService(db).update_business(current_user, business_id, payload, ip_address=ip)


@router.delete("/{business_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_business(
    business_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    ip = request.client.host if request.client else ""
    BusinessService(db).delete_business(current_user, business_id, ip_address=ip)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
