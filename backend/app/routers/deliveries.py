from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_project_access, require_roles
from ..models import Delivery, DeliveryStatus, Material, Role

router = APIRouter(prefix="/projects/{project_slug}/deliveries", tags=["deliveries"])


class DeliveryCreate(BaseModel):
    material_id: int
    delivery_date: date
    quantity: float
    unit_cost: float = 0.0
    receipt_url: str
    photo_url: str
    supplier: str = ""
    status: DeliveryStatus = DeliveryStatus.delivered
    notes: str = ""


@router.get("", response_model=list[Delivery])
def list_deliveries(
    project_slug: str,
    material_id: int | None = None,
    start: date | None = None,
    end: date | None = None,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[Delivery]:
    project = require_project_access(project_slug, session, user)
    stmt = (
        select(Delivery)
        .where(Delivery.project_id == project.id)
        .order_by(Delivery.delivery_date.desc(), Delivery.id.desc())
    )
    if material_id is not None:
        stmt = stmt.where(Delivery.material_id == material_id)
    if start:
        stmt = stmt.where(Delivery.delivery_date >= start)
    if end:
        stmt = stmt.where(Delivery.delivery_date <= end)
    return session.exec(stmt).all()


@router.post("", response_model=Delivery, status_code=status.HTTP_201_CREATED)
def create_delivery(
    project_slug: str,
    body: DeliveryCreate,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.site_engineer)),
) -> Delivery:
    project = require_project_access(project_slug, session, user)
    if not session.get(Material, body.material_id):
        raise HTTPException(status_code=404, detail="Material not found")
    receipt_url = (body.receipt_url or "").strip()
    photo_url = (body.photo_url or "").strip()
    if not receipt_url or not photo_url:
        raise HTTPException(status_code=400, detail="Receipt URL and Photo URL are required")
    d = Delivery(
        project_id=project.id,
        material_id=body.material_id,
        delivery_date=body.delivery_date,
        quantity=body.quantity,
        unit_cost=float(body.unit_cost or 0.0),
        receipt_url=receipt_url,
        photo_url=photo_url,
        supplier=body.supplier.strip(),
        status=body.status,
        notes=body.notes.strip(),
    )
    session.add(d)
    session.commit()
    session.refresh(d)
    return d

