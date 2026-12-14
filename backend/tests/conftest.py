"""Shared pytest fixtures for RuralBiz AI backend tests."""

from pathlib import Path
from typing import Generator

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import Base, build_engine, get_db
from app.main import create_app


@pytest.fixture()
def test_db_path(tmp_path: Path) -> Path:
    return tmp_path / "test_ruralbiz.db"


@pytest.fixture()
def test_settings(test_db_path: Path) -> Settings:
    return Settings(
        app_env="test",
        database_url=f"sqlite:///{test_db_path.as_posix()}",
        redis_url="redis://127.0.0.1:59999/0",  # Intentionally unreachable to test graceful degradation
        prometheus_enabled=True,
    )


@pytest.fixture()
def db_session(test_settings: Settings) -> Generator[Session, None, None]:
    engine = build_engine(test_settings.database_url)
    Base.metadata.create_all(bind=engine)
    from sqlalchemy.orm import sessionmaker

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(test_settings: Settings, db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app(custom_settings=test_settings)

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
