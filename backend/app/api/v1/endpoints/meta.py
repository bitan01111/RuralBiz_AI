"""Platform architecture & metadata endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.schemas.health import PlatformMetaResponse
from app.services.health_service import HealthService

router = APIRouter(prefix="/meta", tags=["Platform Metadata"])


@router.get("/platform", response_model=PlatformMetaResponse, summary="Platform metadata & phase status")
def get_platform_metadata(
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> PlatformMetaResponse:
    service = HealthService(settings=settings, db=db)
    return service.get_platform_meta()
