"""Pydantic v2 schemas for health checks and platform metadata."""

from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Liveness probe response."""

    status: str
    app_name: str
    version: str
    environment: str
    timestamp_utc: datetime


class DependencyStatus(BaseModel):
    """Individual backing dependency probe status."""

    healthy: bool
    detail: str


class ReadinessResponse(BaseModel):
    """Readiness probe verifying database and optional cache dependencies."""

    status: str
    database: DependencyStatus
    redis: DependencyStatus
    timestamp_utc: datetime


class PhaseModuleStatus(BaseModel):
    """Status of each platform phase in the delivery roadmap."""

    phase: int
    name: str
    status: str


class SystemMetadataItem(BaseModel):
    """Persisted metadata item returned from database."""

    model_config = ConfigDict(from_attributes=True)

    key: str
    value: str
    description: str
    updated_at: datetime


class PlatformMetaResponse(BaseModel):
    """Public platform architecture and phase capability metadata."""

    app_name: str
    version: str
    environment: str
    current_phase: int
    supported_languages: List[str]
    roles: List[str]
    modules: List[PhaseModuleStatus]
    database_metadata: List[SystemMetadataItem]
    security_controls: Dict[str, Optional[str]]
