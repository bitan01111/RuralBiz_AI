"""Application configuration loaded strictly from environment variables."""

from functools import lru_cache
import json
from typing import Annotated, List

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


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
    cors_origins: Annotated[List[str], NoDecode] = [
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
            stripped = value.strip()
            if stripped.startswith("["):
                try:
                    parsed = json.loads(stripped)
                    if isinstance(parsed, list):
                        return [str(origin).strip() for origin in parsed if str(origin).strip()]
                except json.JSONDecodeError:
                    pass
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(origin).strip() for origin in value if str(origin).strip()]
        return ["http://localhost:5173"]


    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.app_env.lower() == "production":
            for key_name, val in (
                ("jwt_secret_key", self.jwt_secret_key),
                ("jwt_refresh_secret_key", self.jwt_refresh_secret_key),
            ):
                if len(val) < 32 or "dev-only" in val or "CHANGE_ME" in val:
                    raise ValueError(f"{key_name} must be a strong 32+ char secret in production")
        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
