"""Health and readiness probe endpoints."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.schemas.health import HealthResponse, ReadinessResponse
from app.services.health_service import HealthService

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", response_model=HealthResponse, summary="Liveness probe")
def liveness(
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> HealthResponse:
    service = HealthService(settings=settings, db=db)
    return service.get_liveness()


@router.get("/ready", response_model=ReadinessResponse, summary="Readiness probe")
def readiness(
    response: Response,
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> ReadinessResponse:
    service = HealthService(settings=settings, db=db)
    result = service.get_readiness()
    if not result.database.healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return result
