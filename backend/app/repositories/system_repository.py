"""Repository for system metadata and database probe operations."""

from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.system import SystemMetadata


class SystemRepository:
    """Data-access layer for SystemMetadata records."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_key(self, key: str) -> Optional[SystemMetadata]:
        stmt = select(SystemMetadata).where(SystemMetadata.key == key)
        return self.db.scalar(stmt)

    def list_all(self) -> List[SystemMetadata]:
        stmt = select(SystemMetadata).order_by(SystemMetadata.key.asc())
        return list(self.db.scalars(stmt).all())

    def upsert(self, key: str, value: str, description: str = "") -> SystemMetadata:
        existing = self.get_by_key(key)
        if existing is not None:
            existing.value = value
            if description:
                existing.description = description
            self.db.commit()
            self.db.refresh(existing)
            return existing

        record = SystemMetadata(key=key, value=value, description=description)
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record
