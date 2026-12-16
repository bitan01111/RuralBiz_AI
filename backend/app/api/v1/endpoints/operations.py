"""Phase 9 endpoints: Business Digital Twin, What-If simulator, role dashboards, notifications & PDF/CSV reports."""

from typing import Any, Dict, List
import uuid

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.operations import (
    DashboardRoleOverviewResponse,
    DigitalTwinRequest,
    DigitalTwinResponse,
    NotificationResponse,
)
from app.services.operations_service import OperationsService

router = APIRouter(prefix="/operations", tags=["Digital Twin, Role Dashboards & Reports"])


@router.post("/digital-twin/simulate", response_model=DigitalTwinResponse)
def run_digital_twin_simulation(
    payload: DigitalTwinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DigitalTwinResponse:
    """Run and persist a What-If Business Digital Twin simulation with planned-vs-actual comparison."""
    return OperationsService(db).simulate_digital_twin(current_user, payload)


@router.get("/digital-twin/runs")
def list_digital_twin_runs(
    business_id: uuid.UUID = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    """List saved Digital Twin simulation runs for an owned business."""
    svc = OperationsService(db)
    svc._verify_business_access(current_user, business_id, write=False)
    runs = svc.repo.list_simulations(business_id)
    return [
        {
            "id": str(r.id),
            "scenario_name": r.scenario_name,
            "parameters": r.parameters,
            "projected_summary": r.projected_summary,
            "created_at": r.created_at.isoformat(),
        }
        for r in runs
    ]


@router.get("/dashboard", response_model=DashboardRoleOverviewResponse)
def get_role_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardRoleOverviewResponse:
    """Role-tailored Entrepreneur, Advisor, Verifier, or Super Admin operational dashboard."""
    return OperationsService(db).get_role_dashboard_analytics(current_user)


@router.get("/notifications", response_model=List[NotificationResponse])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[NotificationResponse]:
    """List persistent notifications for the authenticated user."""
    return OperationsService(db).list_notifications(current_user)


@router.patch("/notifications/{notif_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notif_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    """Mark a notification as read."""
    return OperationsService(db).mark_notification_read(current_user, notif_id)


@router.get("/reports/business/{business_id}/csv")
def export_business_csv_report(
    business_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Export business financial ledger and anomalies as downloadable CSV."""
    csv_body = OperationsService(db).generate_business_csv_report(current_user, business_id)
    return Response(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="ruralbiz_report_{business_id}.csv"'},
    )


@router.get("/reports/business/{business_id}/pdf")
def export_business_pdf_report(
    business_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Export executive business financial and planned-vs-actual report as valid PDF."""
    pdf_bytes = OperationsService(db).generate_business_pdf_report(current_user, business_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="ruralbiz_report_{business_id}.pdf"'},
    )
