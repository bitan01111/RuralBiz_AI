"""Health probe and platform metadata business service."""

from datetime import datetime, timezone
from typing import List

import redis
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import check_database_health
from app.repositories.system_repository import SystemRepository
from app.schemas.health import (
    DependencyStatus,
    HealthResponse,
    PhaseModuleStatus,
    PlatformMetaResponse,
    ReadinessResponse,
    SystemMetadataItem,
)

PHASE_ROADMAP: List[PhaseModuleStatus] = [
    PhaseModuleStatus(phase=1, name="Core Architecture, API, DB & UI Foundation", status="completed"),
    PhaseModuleStatus(phase=2, name="Auth, JWT Rotation, RBAC & Business Profiles", status="completed"),
    PhaseModuleStatus(phase=3, name="AI Advisor, Opportunity Intelligence & Business Plans", status="completed"),
    PhaseModuleStatus(phase=4, name="Financial Ledger, Forecasting, Risk & Anomaly ML", status="completed"),
    PhaseModuleStatus(phase=5, name="Government Schemes, pgvector RAG & Eligibility", status="completed"),
    PhaseModuleStatus(phase=6, name="OCR Document Intelligence & Human Verification", status="completed"),
    PhaseModuleStatus(phase=7, name="Multilingual AI (EN/HI/BN) & Voice Assistant", status="completed"),
    PhaseModuleStatus(phase=8, name="Blockchain SHA-256 Document Registry", status="completed"),
    PhaseModuleStatus(phase=9, name="Advisor/Admin Dashboards, Digital Twin & Reports", status="completed"),
    PhaseModuleStatus(phase=10, name="Hardening, Evaluation Benchmarks, CI/CD & Deploy", status="completed"),
]


class HealthService:
    """Provides liveness, readiness, and DB-backed platform metadata."""

    def __init__(self, settings: Settings, db: Session) -> None:
        self.settings = settings
        self.db = db
        self.repo = SystemRepository(db)

    def get_liveness(self) -> HealthResponse:
        return HealthResponse(
            status="ok",
            app_name=self.settings.app_name,
            version=self.settings.app_version,
            environment=self.settings.app_env,
            timestamp_utc=datetime.now(timezone.utc),
        )

    def _check_redis(self) -> DependencyStatus:
        try:
            client = redis.Redis.from_url(
                self.settings.redis_url,
                socket_connect_timeout=1.0,
                socket_timeout=1.0,
            )
            pong = client.ping()
            client.close()
            return DependencyStatus(healthy=bool(pong), detail="connected" if pong else "no pong")
        except Exception as exc:
            return DependencyStatus(healthy=False, detail=f"unavailable ({type(exc).__name__})")

    def get_readiness(self) -> ReadinessResponse:
        db_ok, db_detail = check_database_health(self.db)
        redis_status = self._check_redis()
        # Database connectivity is mandatory for readiness; Redis degrades gracefully in local dev.
        overall = "ready" if db_ok else "degraded"
        return ReadinessResponse(
            status=overall,
            database=DependencyStatus(healthy=db_ok, detail=db_detail),
            redis=redis_status,
            timestamp_utc=datetime.now(timezone.utc),
        )

    def ensure_baseline_metadata(self) -> None:
        """Seed or update platform metadata records in DB."""
        self.repo.upsert(
            key="platform_phase",
            value="10",
            description="Current implemented RuralBiz AI delivery phase",
        )
        self.repo.upsert(
            key="schema_version",
            value="20261214_0008",
            description="Latest Alembic migration revision",
        )

    def get_platform_meta(self) -> PlatformMetaResponse:
        self.ensure_baseline_metadata()
        records = [SystemMetadataItem.model_validate(item) for item in self.repo.list_all()]
        return PlatformMetaResponse(
            app_name=self.settings.app_name,
            version=self.settings.app_version,
            environment=self.settings.app_env,
            current_phase=10,
            supported_languages=["English (en)", "Hindi (hi)", "Bengali (bn)"],
            roles=["Entrepreneur", "Advisor", "Document Verifier", "Super Admin"],
            modules=PHASE_ROADMAP,
            database_metadata=records,
            security_controls={
                "jwt_algorithm": self.settings.jwt_algorithm,
                "access_token_ttl_minutes": str(self.settings.access_token_expire_minutes),
                "document_storage": "private_minio_s3",
                "blockchain_policy": "sha256_fingerprint_only_no_pii",
            },
        )
