from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlmodel import Session

from ..db import get_session
from ..deps import require_project_access, require_roles
from ..models import Role
from ..services import deliveries_by_day, rollup_all_materials, usage_by_day

router = APIRouter(prefix="/projects/{project_slug}/dashboard", tags=["dashboard"])


class Alert(BaseModel):
    type: str
    material_id: int
    material: str
    message: str


class DashboardSummary(BaseModel):
    total_materials: int
    planned_total: float
    delivered_total: float
    consumed_total: float
    on_hand_total: float
    pct_delivered_of_plan: float | None
    pct_consumed_of_plan: float | None


class DashboardResponse(BaseModel):
    summary: DashboardSummary
    rollup: list[dict]
    alerts: list[Alert]
    deliveries_daily: list[dict]
    usage_daily: list[dict]


@router.get("", response_model=DashboardResponse)
def dashboard(
    project_slug: str,
    start: date | None = None,
    end: date | None = None,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> DashboardResponse:
    project = require_project_access(project_slug, session, user)
    rollup = rollup_all_materials(session, project_id=project.id)  # type: ignore[arg-type]

    planned_total = sum(r.planned_quantity for r in rollup)
    delivered_total = sum(r.delivered_quantity for r in rollup)
    consumed_total = sum(r.consumed_quantity for r in rollup)
    on_hand_total = sum(r.on_hand_quantity for r in rollup)
    pct_delivered = (delivered_total / planned_total * 100.0) if planned_total > 0 else None
    pct_consumed = (consumed_total / planned_total * 100.0) if planned_total > 0 else None

    alerts: list[Alert] = []
    for r in rollup:
        # Low stock is interpreted as on-hand <= 0 OR remaining_to_deliver > 0 while on-hand is low.
        # Threshold itself is stored on the Material row; we surface a simple default warning here.
        if r.on_hand_quantity <= 0:
            alerts.append(
                Alert(
                    type="low_stock",
                    material_id=r.material_id,
                    material=r.name,
                    message="Stock is depleted (on-hand is 0 or less).",
                )
            )
        if r.planned_quantity > 0 and r.consumed_quantity > r.planned_quantity:
            alerts.append(
                Alert(
                    type="over_consumption",
                    material_id=r.material_id,
                    material=r.name,
                    message="Consumption exceeds planned quantity.",
                )
            )

    return DashboardResponse(
        summary=DashboardSummary(
            total_materials=len(rollup),
            planned_total=planned_total,
            delivered_total=delivered_total,
            consumed_total=consumed_total,
            on_hand_total=on_hand_total,
            pct_delivered_of_plan=pct_delivered,
            pct_consumed_of_plan=pct_consumed,
        ),
        rollup=[r.__dict__ for r in rollup],
        alerts=alerts,
        deliveries_daily=deliveries_by_day(session, project_id=project.id, start=start, end=end),  # type: ignore[arg-type]
        usage_daily=usage_by_day(session, project_id=project.id, start=start, end=end),  # type: ignore[arg-type]
    )

