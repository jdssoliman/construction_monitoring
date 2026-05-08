from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_roles
from ..models import Delivery, MaterialUsage, PlannedMaterial, Project, ProjectBudget, Role, VariationOrder

router = APIRouter(prefix="/projects", tags=["projects"])


def _slugify(value: str) -> str:
    out = []
    prev_dash = False
    for ch in (value or "").strip().lower():
        is_ok = ("a" <= ch <= "z") or ("0" <= ch <= "9")
        if is_ok:
            out.append(ch)
            prev_dash = False
        else:
            if not prev_dash:
                out.append("-")
                prev_dash = True
    slug = "".join(out).strip("-")
    while "--" in slug:
        slug = slug.replace("--", "-")
    return slug


class VariationOrderIn(BaseModel):
    name: str
    cost: float = 0.0


class ProjectCreate(BaseModel):
    name: str
    location: str = ""
    original_total_contract_price: float = 0.0
    start_date: date | None = None
    target_end_date: date | None = None


class ProjectOut(BaseModel):
    id: int
    slug: str
    name: str
    location: str
    original_total_contract_price: float
    start_date: date | None
    target_end_date: date | None
    created_at: str | None = None
    variation_orders: list[dict] = []


@router.get("", response_model=list[ProjectOut])
def list_projects(
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[ProjectOut]:
    projects = session.exec(select(Project).order_by(Project.name, Project.id)).all()
    out: list[ProjectOut] = []
    for p in projects:
        vos = session.exec(select(VariationOrder).where(VariationOrder.project_id == p.id).order_by(VariationOrder.id)).all()
        out.append(
            ProjectOut(
                id=p.id or 0,
                slug=p.slug,
                name=p.name,
                location=p.location or "",
                original_total_contract_price=float(p.original_total_contract_price or 0.0),
                start_date=p.start_date,
                target_end_date=p.target_end_date,
                created_at=p.created_at.isoformat() if getattr(p, "created_at", None) else None,
                variation_orders=[{"id": vo.id, "name": vo.name, "cost": vo.cost} for vo in vos],
            )
        )
    return out


@router.get("/{project_slug}", response_model=ProjectOut)
def get_project(
    project_slug: str,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> ProjectOut:
    proj = session.exec(select(Project).where(Project.slug == project_slug)).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    vos = session.exec(
        select(VariationOrder).where(VariationOrder.project_id == proj.id).order_by(VariationOrder.id)
    ).all()
    return ProjectOut(
        id=proj.id or 0,
        slug=proj.slug,
        name=proj.name,
        location=proj.location or "",
        original_total_contract_price=float(proj.original_total_contract_price or 0.0),
        start_date=proj.start_date,
        target_end_date=proj.target_end_date,
        created_at=proj.created_at.isoformat() if getattr(proj, "created_at", None) else None,
        variation_orders=[{"id": vo.id, "name": vo.name, "cost": vo.cost} for vo in vos],
    )


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    body: ProjectCreate,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> ProjectOut:
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")

    slug = _slugify(name)
    if not slug:
        raise HTTPException(status_code=400, detail="Project name results in an empty slug")

    base_slug = slug
    i = 2
    while session.exec(select(Project).where(Project.slug == slug)).first() is not None:
        slug = f"{base_slug}-{i}"
        i += 1

    p = Project(
        slug=slug,
        name=name,
        location=(body.location or "").strip(),
        original_total_contract_price=float(body.original_total_contract_price or 0.0),
        start_date=body.start_date,
        target_end_date=body.target_end_date,
    )
    session.add(p)
    session.commit()
    session.refresh(p)

    return ProjectOut(
        id=p.id or 0,
        slug=p.slug,
        name=p.name,
        location=p.location or "",
        original_total_contract_price=float(p.original_total_contract_price or 0.0),
        start_date=p.start_date,
        target_end_date=p.target_end_date,
        created_at=p.created_at.isoformat() if getattr(p, "created_at", None) else None,
        variation_orders=[],
    )


@router.get("/{project_slug}/variation-orders", response_model=list[dict])
def list_variation_orders(
    project_slug: str,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[dict]:
    proj = session.exec(select(Project).where(Project.slug == project_slug)).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    rows = session.exec(
        select(VariationOrder).where(VariationOrder.project_id == proj.id).order_by(VariationOrder.id)
    ).all()
    return [{"id": vo.id, "name": vo.name, "cost": vo.cost} for vo in rows]


@router.post("/{project_slug}/variation-orders", response_model=dict, status_code=status.HTTP_201_CREATED)
def create_variation_order(
    project_slug: str,
    body: VariationOrderIn,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> dict:
    proj = session.exec(select(Project).where(Project.slug == project_slug)).first()
    if not proj or proj.id is None:
        raise HTTPException(status_code=404, detail="Project not found")
    name = (body.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Variation order name is required")
    vo = VariationOrder(project_id=proj.id, name=name, cost=float(body.cost or 0.0))
    session.add(vo)
    session.commit()
    session.refresh(vo)
    return {"id": vo.id, "name": vo.name, "cost": vo.cost}


@router.delete("/{project_slug}/variation-orders/{vo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_variation_order(
    project_slug: str,
    vo_id: int,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> None:
    proj = session.exec(select(Project).where(Project.slug == project_slug)).first()
    if not proj or proj.id is None:
        raise HTTPException(status_code=404, detail="Project not found")
    vo = session.get(VariationOrder, vo_id)
    if not vo or vo.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Variation order not found")
    session.delete(vo)
    session.commit()


@router.delete("/{project_slug}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_slug: str,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> None:
    if project_slug == "default":
        raise HTTPException(status_code=400, detail="Default project cannot be deleted")
    proj = session.exec(select(Project).where(Project.slug == project_slug)).first()
    if not proj or proj.id is None:
        raise HTTPException(status_code=404, detail="Project not found")

    pid = proj.id
    # Manual cascade delete for SQLite.
    for model in (VariationOrder, PlannedMaterial, Delivery, MaterialUsage, ProjectBudget):
        rows = session.exec(select(model).where(model.project_id == pid)).all()
        for r in rows:
            session.delete(r)
        session.commit()

    session.delete(proj)
    session.commit()

