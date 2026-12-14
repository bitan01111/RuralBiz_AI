"""SQLAlchemy 2.0 database engine, session factory, and base model mixins."""

from datetime import datetime, timezone
from functools import lru_cache
from typing import Generator
import uuid

from sqlalchemy import DateTime, Engine, create_engine, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from sqlalchemy.types import Uuid

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""


class UUIDPrimaryKeyMixin:
    """Reusable UUID primary key column."""

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )


class TimestampMixin:
    """UTC created_at and updated_at columns."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


def build_engine(database_url: str, echo: bool = False) -> Engine:
    """Create SQLAlchemy engine configured for PostgreSQL or SQLite."""
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    return create_engine(
        database_url,
        echo=echo,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


@lru_cache
def get_engine() -> Engine:
    """Return cached SQLAlchemy engine based on active settings."""
    settings = get_settings()
    return build_engine(settings.database_url, echo=settings.db_echo)


def get_session_factory() -> sessionmaker[Session]:
    """Return sessionmaker bound to active engine."""
    return sessionmaker(autocommit=False, autoflush=False, bind=get_engine(), class_=Session)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a transactional database session."""
    SessionLocal = get_session_factory()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_health(db: Session) -> tuple[bool, str]:
    """Execute lightweight query to confirm database responsiveness."""
    try:
        db.execute(text("SELECT 1"))
        return True, db.bind.dialect.name if db.bind is not None else "unknown"
    except Exception as exc:
        return False, str(exc)
