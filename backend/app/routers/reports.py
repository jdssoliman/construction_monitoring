from __future__ import annotations

import csv
import io
from datetime import date

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_project_access, require_roles
from ..models import Delivery, MaterialUsage, Role
from ..services import rollup_all_materials

router = APIRouter(prefix="/projects/{project_slug}/reports", tags=["reports"])


@router.get("/inventory.csv")
def export_inventory_csv(
    project_slug: str,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.management)),
) -> StreamingResponse:
    project = require_project_access(project_slug, session, user)
    rollup = rollup_all_materials(session, project_id=project.id)  # type: ignore[arg-type]
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(
        [
            "material",
            "unit",
            "planned_quantity",
            "delivered_quantity",
            "consumed_quantity",
            "on_hand_quantity",
            "remaining_to_deliver",
            "variance_to_plan",
        ]
    )
    for r in rollup:
        w.writerow(
            [
                r.name,
                r.unit,
                r.planned_quantity,
                r.delivered_quantity,
                r.consumed_quantity,
                r.on_hand_quantity,
                r.remaining_to_deliver,
                r.variance_to_plan,
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="inventory.csv"'},
    )


@router.get("/deliveries.csv")
def export_deliveries_csv(
    project_slug: str,
    start: date | None = None,
    end: date | None = None,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.management)),
) -> StreamingResponse:
    project = require_project_access(project_slug, session, user)
    stmt = select(Delivery).where(Delivery.project_id == project.id).order_by(Delivery.delivery_date, Delivery.id)
    if start:
        stmt = stmt.where(Delivery.delivery_date >= start)
    if end:
        stmt = stmt.where(Delivery.delivery_date <= end)
    rows = session.exec(stmt).all()

    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["delivery_date", "material_id", "quantity", "supplier", "status", "notes"])
    for d in rows:
        w.writerow([d.delivery_date.isoformat(), d.material_id, d.quantity, d.supplier, d.status, d.notes])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="deliveries.csv"'},
    )


@router.get("/usage.csv")
def export_usage_csv(
    project_slug: str,
    start: date | None = None,
    end: date | None = None,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.management)),
) -> StreamingResponse:
    project = require_project_access(project_slug, session, user)
    stmt = (
        select(MaterialUsage)
        .where(MaterialUsage.project_id == project.id)
        .order_by(MaterialUsage.usage_date, MaterialUsage.id)
    )
    if start:
        stmt = stmt.where(MaterialUsage.usage_date >= start)
    if end:
        stmt = stmt.where(MaterialUsage.usage_date <= end)
    rows = session.exec(stmt).all()

    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["usage_date", "material_id", "quantity_used", "notes"])
    for u in rows:
        w.writerow([u.usage_date.isoformat(), u.material_id, u.quantity_used, u.notes])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="usage.csv"'},
    )

