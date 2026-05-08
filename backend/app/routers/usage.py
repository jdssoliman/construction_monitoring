from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_project_access, require_roles
from ..models import Material, MaterialUsage, Role

router = APIRouter(prefix="/projects/{project_slug}/usage", tags=["usage"])


class UsageCreate(BaseModel):
    material_id: int
    usage_date: date
    quantity_used: float
    evidence_url: str = ""
    notes: str = ""


@router.get("", response_model=list[MaterialUsage])
def list_usage(
    project_slug: str,
    material_id: int | None = None,
    start: date | None = None,
    end: date | None = None,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[MaterialUsage]:
    project = require_project_access(project_slug, session, user)
    stmt = (
        select(MaterialUsage)
        .where(MaterialUsage.project_id == project.id)
        .order_by(MaterialUsage.usage_date.desc(), MaterialUsage.id.desc())
    )
    if material_id is not None:
        stmt = stmt.where(MaterialUsage.material_id == material_id)
    if start:
        stmt = stmt.where(MaterialUsage.usage_date >= start)
    if end:
        stmt = stmt.where(MaterialUsage.usage_date <= end)
    return session.exec(stmt).all()


@router.post("", response_model=MaterialUsage, status_code=status.HTTP_201_CREATED)
def create_usage(
    project_slug: str,
    body: UsageCreate,
    session: Session = Depends(get_session),
    user=Depends(require_roles(Role.admin, Role.site_engineer)),
) -> MaterialUsage:
    project = require_project_access(project_slug, session, user)
    if not session.get(Material, body.material_id):
        raise HTTPException(status_code=404, detail="Material not found")
    u = MaterialUsage(
        project_id=project.id,
        material_id=body.material_id,
        usage_date=body.usage_date,
        quantity_used=body.quantity_used,
        evidence_url=(body.evidence_url or "").strip(),
        notes=body.notes.strip(),
    )
    session.add(u)
    session.commit()
    session.refresh(u)
    return u

