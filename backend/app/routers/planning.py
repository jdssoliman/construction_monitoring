from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_project_access, require_roles
from ..models import Material, PlannedMaterial, Role

router = APIRouter(prefix="/projects/{project_slug}/planning", tags=["planning"])


class PlannedMaterialUpsert(BaseModel):
    material_id: int
    planned_quantity: float
    unit_cost: float = 0.0
    planned_start: date | None = None
    planned_end: date | None = None


@router.get("", response_model=list[PlannedMaterial])
def list_planned_materials(
    project_slug: str,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[PlannedMaterial]:
    project = require_project_access(project_slug, session, user)
    return session.exec(
        select(PlannedMaterial).where(PlannedMaterial.project_id == project.id).order_by(PlannedMaterial.id)
    ).all()


@router.post("", response_model=PlannedMaterial, status_code=status.HTTP_201_CREATED)
def upsert_planned_material(
    project_slug: str,
    body: PlannedMaterialUpsert,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin)),
) -> PlannedMaterial:
    project = require_project_access(project_slug, session, user)
    material = session.get(Material, body.material_id)
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")

    existing = session.exec(
        select(PlannedMaterial).where(
            PlannedMaterial.project_id == project.id,
            PlannedMaterial.material_id == body.material_id,
        )
    ).first()
    if existing:
        existing.planned_quantity = body.planned_quantity
        existing.unit_cost = float(body.unit_cost or 0.0)
        existing.planned_start = body.planned_start
        existing.planned_end = body.planned_end
        session.add(existing)
        session.commit()
        session.refresh(existing)
        return existing

    pm = PlannedMaterial(
        project_id=project.id,
        material_id=body.material_id,
        planned_quantity=body.planned_quantity,
        unit_cost=float(body.unit_cost or 0.0),
        planned_start=body.planned_start,
        planned_end=body.planned_end,
    )
    session.add(pm)
    session.commit()
    session.refresh(pm)
    return pm

