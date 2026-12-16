"""Service for Digital Twin simulations, What-If engine, role dashboards, notifications & PDF/CSV reports."""

import csv
import io
import math
from typing import Any, Dict, List
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.security import (
    ROLE_ADVISOR,
    ROLE_ENTREPRENEUR,
    ROLE_SUPER_ADMIN,
    ROLE_VERIFIER,
)
from app.models.auth import User
from app.models.business import Business
from app.repositories.business_repository import BusinessRepository
from app.repositories.document_repository import DocumentRepository
from app.repositories.finance_repository import FinanceRepository, MLRepository
from app.repositories.operations_repository import OperationsRepository
from app.schemas.operations import (
    DashboardRoleOverviewResponse,
    DigitalTwinMonthPoint,
    DigitalTwinRequest,
    DigitalTwinResponse,
    NotificationResponse,
    PlannedVsActualComparison,
)
from app.services.document_intelligence_service import DocumentIntelligenceService


def _escape_pdf_text(text: str) -> str:
    ascii_safe = text.encode("latin-1", errors="replace").decode("latin-1")
    return ascii_safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def render_clean_pdf_bytes(title: str, lines: List[str]) -> bytes:
    """Build a standalone, valid PDF 1.4 document readable by standard viewers and pypdf."""
    content_ops: List[str] = ["BT", "/F1 14 Tf", "50 760 Td", f"({_escape_pdf_text(title)}) Tj"]
    content_ops.extend(["/F1 10 Tf", "0 -24 Td"])
    for line in lines[:34]:
        content_ops.append(f"({_escape_pdf_text(line)}) Tj")
        content_ops.append("0 -16 Td")
    content_ops.append("ET")
    stream_str = "\n".join(content_ops)
    stream_bytes = stream_str.encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1")
        + stream_bytes
        + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets: List[int] = [0]
    for obj in objects:
        offsets.append(buf.tell())
        buf.write(obj)
    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    buf.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.write(f"{off:010d} 00000 n \n".encode("latin-1"))
    buf.write(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return buf.getvalue()


class OperationsService:
    """Powers Digital Twin simulations, notifications, role dashboards, and PDF/CSV reporting."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = OperationsRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.fin_repo = FinanceRepository(db)
        self.ml_repo = MLRepository(db)
        self.doc_repo = DocumentRepository(db)

    def _role_name(self, user: User) -> str:
        return user.role.name if user.role else ROLE_ENTREPRENEUR

    def _verify_business_access(self, user: User, business_id: uuid.UUID, write: bool = False) -> Business:
        biz = self.biz_repo.get_by_id(business_id)
        if biz is None:
            raise AppException("BUSINESS_NOT_FOUND", "Business not found", 404)
        role = self._role_name(user)
        if role == ROLE_SUPER_ADMIN:
            return biz
        if not write and role == ROLE_ADVISOR:
            return biz
        if biz.owner_id == user.id:
            return biz
        raise AppException("FORBIDDEN", "You do not have access to this business", 403)

    def simulate_digital_twin(
        self,
        user: User,
        payload: DigitalTwinRequest,
    ) -> DigitalTwinResponse:
        biz = self._verify_business_access(user, payload.business_id, write=True)

        # Anchor baseline against actual transaction summary if recorded, else profile values
        txs = self.fin_repo.list_transactions_by_business(biz.id, limit=200)
        actual_income = sum(t.amount for t in txs if t.transaction_type == "income")
        actual_expense = sum(t.amount for t in txs if t.transaction_type == "expense")
        base_rev = actual_income if actual_income > 0 else max(1000.0, float(biz.monthly_revenue))
        base_exp = actual_expense if actual_expense > 0 else max(500.0, float(biz.monthly_expenses))
        base_profit = base_rev - base_exp

        # Apply What-If multipliers
        price_mult = 1.0 + payload.price_change_pct / 100.0
        demand_mult = 1.0 + payload.demand_change_pct / 100.0
        exp_mult = 1.0 + payload.expense_change_pct / 100.0

        # Price hikes slightly dampen elasticity if demand override wasn't already pushed negative
        sim_rev = round(max(0.0, base_rev * price_mult * demand_mult), 2)
        # Variable expenses scale partially with higher demand volume
        demand_cost_factor = 1.0 + max(0.0, payload.demand_change_pct / 100.0) * 0.45
        sim_exp = round(max(0.0, base_exp * exp_mult * demand_cost_factor), 2)
        sim_profit = round(sim_rev - sim_exp, 2)
        delta = round(sim_profit - base_profit, 2)

        net_upfront = max(0.0, payload.extra_investment_inr - payload.subsidy_grant_inr)
        break_even = (
            max(1, math.ceil(net_upfront / sim_profit))
            if (net_upfront > 0 and sim_profit > 0)
            else (1 if net_upfront == 0 and sim_profit > 0 else None)
        )

        series: List[DigitalTwinMonthPoint] = []
        cum_cash = float(payload.subsidy_grant_inr) - float(payload.extra_investment_inr)
        for m in range(1, payload.horizon_months + 1):
            ramp = min(1.0, 0.6 + 0.08 * m)
            m_rev = round(base_rev + (sim_rev - base_rev) * ramp, 2)
            m_exp = round(base_exp + (sim_exp - base_exp) * ramp, 2)
            m_prof = round(m_rev - m_exp, 2)
            cum_cash = round(cum_cash + m_prof, 2)
            series.append(
                DigitalTwinMonthPoint(
                    month_label=f"Month +{m}",
                    baseline_profit=round(base_profit, 2),
                    simulated_revenue=m_rev,
                    simulated_expenses=m_exp,
                    simulated_profit=m_prof,
                    cumulative_cash=cum_cash,
                )
            )

        plan = self.repo.get_latest_plan(biz.id)
        planned_rev = float(plan.estimated_monthly_revenue) if plan else float(biz.monthly_revenue)
        planned_prof = (
            float(plan.estimated_monthly_profit)
            if plan
            else float(biz.monthly_revenue - biz.monthly_expenses)
        )
        rev_var_pct = round(((base_rev - planned_rev) / max(1.0, planned_rev)) * 100.0, 1)
        prof_var_pct = round(
            ((base_profit - planned_prof) / max(1.0, abs(planned_prof))) * 100.0, 1
        )
        pva_status = (
            "Outperforming Plan"
            if prof_var_pct >= 5.0
            else "On Track"
            if prof_var_pct >= -10.0
            else "Behind Plan — Cost Review Needed"
        )

        recs: List[str] = []
        if delta > 0:
            recs.append(
                f"Projected monthly profit increases by INR {delta:,.0f} under '{payload.scenario_name}'."
            )
        else:
            recs.append(
                f"Simulated net monthly surplus drops by INR {abs(delta):,.0f}; avoid expanding fixed expenses."
            )
        if payload.subsidy_grant_inr > 0 and payload.extra_investment_inr > 0:
            recs.append(
                f"Subsidy support lowers net capital outlay from INR {payload.extra_investment_inr:,.0f} to INR {net_upfront:,.0f}."
            )
        if break_even:
            recs.append(f"Estimated incremental capital payback horizon is ~{break_even} month(s).")
        recs.append("All Digital Twin scenarios are illustrative estimates — track actual monthly ledger variance.")

        pva = PlannedVsActualComparison(
            planned_monthly_revenue=round(planned_rev, 2),
            actual_monthly_revenue=round(base_rev, 2),
            revenue_variance_pct=rev_var_pct,
            planned_monthly_profit=round(planned_prof, 2),
            actual_monthly_profit=round(base_profit, 2),
            profit_variance_pct=prof_var_pct,
            status_label=pva_status,
        )

        summary_payload: Dict[str, Any] = {
            "baseline_monthly_revenue": round(base_rev, 2),
            "baseline_monthly_expenses": round(base_exp, 2),
            "baseline_monthly_profit": round(base_profit, 2),
            "simulated_monthly_revenue": sim_rev,
            "simulated_monthly_expenses": sim_exp,
            "simulated_monthly_profit": sim_profit,
            "monthly_profit_delta": delta,
            "break_even_months": break_even,
            "projected_series": [pt.model_dump() for pt in series],
            "planned_vs_actual": pva.model_dump(),
            "growth_recommendations": recs,
        }
        saved = self.repo.save_simulation(
            business_id=biz.id,
            owner_id=biz.owner_id,
            scenario_name=payload.scenario_name,
            parameters=payload.model_dump(mode="json"),
            projected_summary=summary_payload,
        )

        return DigitalTwinResponse(
            id=saved.id,
            business_id=biz.id,
            scenario_name=saved.scenario_name,
            baseline_monthly_revenue=summary_payload["baseline_monthly_revenue"],
            baseline_monthly_expenses=summary_payload["baseline_monthly_expenses"],
            baseline_monthly_profit=summary_payload["baseline_monthly_profit"],
            simulated_monthly_revenue=sim_rev,
            simulated_monthly_expenses=sim_exp,
            simulated_monthly_profit=sim_profit,
            monthly_profit_delta=delta,
            break_even_months=break_even,
            projected_series=series,
            planned_vs_actual=pva,
            growth_recommendations=recs,
            is_synthetic_simulation=True,
            created_at=saved.created_at,
        )

    def _sync_dynamic_notifications(self, user: User) -> List[NotificationResponse]:
        existing = self.repo.list_notifications(user.id)
        if not existing:
            # Generate real contextual notifications from saved alerts / business state
            alerts = DocumentIntelligenceService(self.db).list_alerts(user)
            if alerts:
                self.repo.create_notification(
                    user_id=user.id,
                    category="compliance",
                    severity="warning",
                    title=f"{len(alerts)} Document Compliance Alert(s)",
                    message=f"Review {alerts[0].file_name} for expiry or missing-field completion.",
                    action_url="/documents",
                )
            else:
                self.repo.create_notification(
                    user_id=user.id,
                    category="advisory",
                    severity="info",
                    title="Run Your Monthly Digital Twin Check",
                    message="Compare planned vs. actual revenue under the Business Digital Twin simulator.",
                    action_url="/digital-twin",
                )
            existing = self.repo.list_notifications(user.id)
        return [NotificationResponse.model_validate(n) for n in existing]

    def list_notifications(self, user: User) -> List[NotificationResponse]:
        return self._sync_dynamic_notifications(user)

    def mark_notification_read(self, user: User, notif_id: uuid.UUID) -> NotificationResponse:
        notif = self.repo.get_notification(notif_id)
        if notif is None:
            raise AppException("NOTIFICATION_NOT_FOUND", "Notification not found", 404)
        if notif.user_id != user.id and self._role_name(user) != ROLE_SUPER_ADMIN:
            raise AppException("FORBIDDEN", "Cannot modify another user's notification", 403)
        updated = self.repo.mark_notification_read(notif)
        return NotificationResponse.model_validate(updated)

    def get_role_dashboard_analytics(self, user: User) -> DashboardRoleOverviewResponse:
        role = self._role_name(user)
        alerts = self._sync_dynamic_notifications(user)

        if role == ROLE_SUPER_ADMIN:
            users = self.repo.list_all_users()
            businesses = self.repo.list_all_businesses(limit=100)
            docs = self.repo.list_all_documents()
            pending_docs = sum(1 for d in docs if d.status == "Pending")
            return DashboardRoleOverviewResponse(
                role=role,
                headline="Super Admin Platform Operations",
                metrics={
                    "total_users": len(users),
                    "total_businesses": len(businesses),
                    "total_documents": len(docs),
                    "pending_verifications": pending_docs,
                },
                recent_alerts=alerts,
                portfolio_items=[
                    {
                        "id": str(b.id),
                        "name": b.name,
                        "category": b.category,
                        "location": b.location,
                        "monthly_revenue": b.monthly_revenue,
                        "monthly_expenses": b.monthly_expenses,
                    }
                    for b in businesses[:10]
                ],
            )

        if role in {ROLE_ADVISOR, ROLE_VERIFIER}:
            businesses = self.repo.list_all_businesses(limit=50)
            docs = self.repo.list_all_documents()
            pending_docs = sum(1 for d in docs if d.status == "Pending")
            return DashboardRoleOverviewResponse(
                role=role,
                headline=(
                    "Advisor Micro-Enterprise Portfolio"
                    if role == ROLE_ADVISOR
                    else "Document Verifier Compliance Queue"
                ),
                metrics={
                    "assigned_businesses": len(businesses),
                    "pending_verifications": pending_docs,
                    "verified_documents": sum(1 for d in docs if d.status == "Verified"),
                },
                recent_alerts=alerts,
                portfolio_items=[
                    {
                        "id": str(b.id),
                        "name": b.name,
                        "category": b.category,
                        "location": b.location,
                        "monthly_revenue": b.monthly_revenue,
                        "monthly_expenses": b.monthly_expenses,
                    }
                    for b in businesses[:10]
                ],
            )

        # Entrepreneur role: scoped strictly to owned businesses
        my_businesses = self.biz_repo.list_by_owner(user.id)
        primary = my_businesses[0] if my_businesses else None
        tx_count = 0
        anom_count = 0
        if primary:
            txs = self.fin_repo.list_transactions_by_business(primary.id, limit=200)
            tx_count = len(txs)
            anom_count = sum(1 for t in txs if t.is_anomaly)
        my_docs = self.doc_repo.list_by_owner(user.id)

        return DashboardRoleOverviewResponse(
            role=role,
            headline="Entrepreneur Enterprise Workspace",
            metrics={
                "business_count": len(my_businesses),
                "monthly_revenue": primary.monthly_revenue if primary else 0.0,
                "monthly_expenses": primary.monthly_expenses if primary else 0.0,
                "transaction_count": tx_count,
                "anomaly_count": anom_count,
                "document_count": len(my_docs),
            },
            recent_alerts=alerts,
            portfolio_items=[
                {
                    "id": str(b.id),
                    "name": b.name,
                    "category": b.category,
                    "location": b.location,
                    "monthly_revenue": b.monthly_revenue,
                    "monthly_expenses": b.monthly_expenses,
                }
                for b in my_businesses
            ],
        )

    def generate_business_csv_report(self, user: User, business_id: uuid.UUID) -> str:
        biz = self._verify_business_access(user, business_id, write=False)
        txs = self.fin_repo.list_transactions_by_business(biz.id, limit=250)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["Business", biz.name, "Category", biz.category, "Location", biz.location])
        writer.writerow(["Date", "Type", "Category", "Amount (INR)", "Payment Mode", "Anomaly Flagged"])
        for t in txs:
            writer.writerow(
                [
                    t.occurred_at.strftime("%Y-%m-%d"),
                    t.transaction_type,
                    t.category,
                    f"{t.amount:.2f}",
                    t.payment_mode,
                    "YES" if t.is_anomaly else "NO",
                ]
            )
        return buf.getvalue()

    def generate_business_pdf_report(self, user: User, business_id: uuid.UUID) -> bytes:
        biz = self._verify_business_access(user, business_id, write=False)
        txs = self.fin_repo.list_transactions_by_business(biz.id, limit=250)
        total_inc = sum(t.amount for t in txs if t.transaction_type == "income")
        total_exp = sum(t.amount for t in txs if t.transaction_type == "expense")
        anom_cnt = sum(1 for t in txs if t.is_anomaly)
        plan = self.repo.get_latest_plan(biz.id)

        lines = [
            f"Business Name: {biz.name} ({biz.business_type})",
            f"Category: {biz.category} | Location: {biz.location}",
            f"Initial Investment: INR {biz.initial_investment:,.0f} | Employees: {biz.employees}",
            f"Profile Monthly Revenue: INR {biz.monthly_revenue:,.0f}",
            f"Profile Monthly Expenses: INR {biz.monthly_expenses:,.0f}",
            "--- Ledger & Anomaly Summary ---",
            f"Recorded Transactions: {len(txs)} | Anomaly Alerts: {anom_cnt}",
            f"Ledger Total Income: INR {total_inc:,.0f} | Total Expenses: INR {total_exp:,.0f}",
        ]
        if plan:
            lines.extend(
                [
                    "--- Latest Saved Business Plan ---",
                    f"Plan Title: {plan.title}",
                    f"Planned Monthly Profit: INR {plan.estimated_monthly_profit:,.0f} (Payback: {plan.payback_months or 'N/A'} mo)",
                ]
            )
        lines.append("Generated by RuralBiz AI — Financial projections are illustrative benchmarks only.")
        return render_clean_pdf_bytes(f"RuralBiz AI Executive Report — {biz.name}", lines)
