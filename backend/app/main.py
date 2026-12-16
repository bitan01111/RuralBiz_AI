"""FastAPI application factory and Prometheus metrics exposition."""

from contextlib import asynccontextmanager
import logging
from typing import AsyncIterator

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy.orm import sessionmaker

from app.api.v1.router import api_router
from app.core.config import Settings, get_settings
from app.core.database import build_engine
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.pgvector_sync import ensure_pgvector_schema_and_sync
from app.middleware.request_context import RequestContextMiddleware

logger = logging.getLogger("ruralbiz.app")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = getattr(app.state, "settings", None) or get_settings()
    logger.info(
        "Starting %s v%s (env=%s)",
        settings.app_name,
        settings.app_version,
        settings.app_env,
    )
    if settings.app_env != "test" and settings.database_url.startswith("postgresql"):
        try:
            eng = build_engine(settings.database_url)
            SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)
            with SessionLocal() as db:
                sync_res = ensure_pgvector_schema_and_sync(db)
                logger.info("pgvector startup sync: %s", sync_res)
            eng.dispose()
        except Exception as exc:
            logger.warning("pgvector startup sync skipped (%s)", type(exc).__name__)
    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    settings = custom_settings or get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Enterprise-grade AI/ML-powered rural micro-entrepreneurship and "
            "financial intelligence platform for India."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )
    app.state.settings = settings
    if custom_settings is not None:
        app.dependency_overrides[get_settings] = lambda: custom_settings

    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.api_v1_prefix)

    @app.get("/", tags=["Root"])
    def root() -> dict:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "docs": "/docs",
            "health": f"{settings.api_v1_prefix}/health",
        }

    if settings.prometheus_enabled:

        @app.get("/metrics", include_in_schema=False)
        def metrics() -> Response:
            return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app()
