"""Application configuration loaded strictly from environment variables."""

from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration for RuralBiz AI backend."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = "RuralBiz AI"
    app_env: str = "development"
    app_version: str = "0.1.0"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    cors_origins: List[str] = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://localhost",
    ]

    # Database & Cache
    database_url: str = "sqlite:///./ruralbiz_dev.db"
    redis_url: str = "redis://localhost:6379/0"
    db_echo: bool = False

    # Security
    jwt_secret_key: str = "dev-only-change-before-production"
    jwt_refresh_secret_key: str = "dev-only-refresh-change-before-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    bcrypt_rounds: int = 12

    # Object Storage
    minio_endpoint: str = "localhost:9000"
    minio_bucket_documents: str = "ruralbiz-documents"
    minio_bucket_models: str = "ruralbiz-models"
    minio_secure: bool = False

    # Observability
    log_level: str = "INFO"
    prometheus_enabled: bool = True

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(origin).strip() for origin in value if str(origin).strip()]
        return ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
