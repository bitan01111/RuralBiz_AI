"""Repository for notifications, Digital Twin simulations, and cross-module portfolio queries."""

from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.auth import User
from app.models.business import Business
from app.models.business_plan import BusinessPlan
from app.models.document import DocumentRecord
from app.models.operations import Notification, SimulationRun


class OperationsRepository:
    """Data-access layer for Phase 9 notifications, simulation runs, and role portfolio reads."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def list_notifications(self, user_id: uuid.UUID, limit: int = 30) -> List[Notification]:
        stmt = (
            select(Notification)
            .where(Notification.user_id == user_id)
            .order_by(Notification.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def create_notification(
        self,
        *,
        user_id: uuid.UUID,
        category: str,
        severity: str,
        title: str,
        message: str,
        action_url: str = "/dashboard",
    ) -> Notification:
        notif = Notification(
            user_id=user_id,
            category=category,
            severity=severity,
            title=title[:180],
            message=message,
            action_url=action_url,
            is_read=False,
        )
        self.db.add(notif)
        self.db.commit()
        self.db.refresh(notif)
        return notif

    def get_notification(self, notif_id: uuid.UUID) -> Optional[Notification]:
        return self.db.scalar(select(Notification).where(Notification.id == notif_id))

    def mark_notification_read(self, notif: Notification) -> Notification:
        notif.is_read = True
        self.db.commit()
        self.db.refresh(notif)
        return notif

    def save_simulation(
        self,
        *,
        business_id: uuid.UUID,
        owner_id: uuid.UUID,
        scenario_name: str,
        parameters: Dict[str, Any],
        projected_summary: Dict[str, Any],
    ) -> SimulationRun:
        run = SimulationRun(
            business_id=business_id,
            owner_id=owner_id,
            scenario_name=scenario_name,
            parameters=parameters,
            projected_summary=projected_summary,
            is_synthetic_simulation=True,
        )
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    def list_simulations(self, business_id: uuid.UUID, limit: int = 15) -> List[SimulationRun]:
        stmt = (
            select(SimulationRun)
            .where(SimulationRun.business_id == business_id)
            .order_by(SimulationRun.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def get_latest_plan(self, business_id: uuid.UUID) -> Optional[BusinessPlan]:
        stmt = (
            select(BusinessPlan)
            .where(BusinessPlan.business_id == business_id)
            .order_by(BusinessPlan.created_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def list_all_businesses(self, limit: int = 50) -> List[Business]:
        return list(self.db.scalars(select(Business).order_by(Business.created_at.desc()).limit(limit)).all())

    def list_all_users(self) -> List[User]:
        return list(self.db.scalars(select(User)).all())

    def list_all_documents(self) -> List[DocumentRecord]:
        return list(self.db.scalars(select(DocumentRecord)).all())
