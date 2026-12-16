"""API v1 root router aggregating all module routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    advisory,
    assistant,
    auth,
    businesses,
    documents,
    finance,
    health,
    meta,
    ml,
    onboarding,
    operations,
    schemes,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(meta.router)
api_router.include_router(auth.router)
api_router.include_router(onboarding.router)
api_router.include_router(businesses.router)
api_router.include_router(advisory.router)
api_router.include_router(finance.router)
api_router.include_router(ml.router)
api_router.include_router(schemes.router)
api_router.include_router(assistant.router)
api_router.include_router(documents.router)
api_router.include_router(operations.router)
api_router.include_router(admin.router)
