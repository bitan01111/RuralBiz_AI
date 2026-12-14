"""API v1 root router aggregating all module routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    advisory,
    auth,
    businesses,
    health,
    meta,
    onboarding,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(meta.router)
api_router.include_router(auth.router)
api_router.include_router(onboarding.router)
api_router.include_router(businesses.router)
api_router.include_router(advisory.router)
api_router.include_router(admin.router)
