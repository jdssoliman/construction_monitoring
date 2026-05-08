from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import get_project_by_slug, require_roles
from ..models import Delivery, DeliveryStatus, Material, Role

router = APIRouter(prefix="/projects/{project_slug}/deliveries", tags=["deliveries"])


class DeliveryCreate(BaseModel):
    material_id: int
    delivery_date: date
    quantity: float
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
    _user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[Delivery]:
    project = get_project_by_slug(project_slug, session)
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
    _user=Depends(require_roles(Role.admin, Role.site_engineer)),
) -> Delivery:
    project = get_project_by_slug(project_slug, session)
    if not session.get(Material, body.material_id):
        raise HTTPException(status_code=404, detail="Material not found")
    d = Delivery(
        project_id=project.id,
        material_id=body.material_id,
        delivery_date=body.delivery_date,
        quantity=body.quantity,
        supplier=body.supplier.strip(),
        status=body.status,
        notes=body.notes.strip(),
    )
    session.add(d)
    session.commit()
    session.refresh(d)
    return d

