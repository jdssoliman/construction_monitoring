from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_roles
from ..models import Delivery, Material, MaterialUsage, PlannedMaterial, Role

router = APIRouter(prefix="/materials", tags=["materials"])


class MaterialCreate(BaseModel):
    name: str
    unit: str = "unit"
    low_stock_threshold: float = 0.0


class MaterialUpdate(BaseModel):
    name: str | None = None
    unit: str | None = None
    low_stock_threshold: float | None = None


@router.get("", response_model=list[Material])
def list_materials(
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin, Role.site_engineer, Role.management)),
) -> list[Material]:
    return session.exec(select(Material).order_by(Material.name)).all()


@router.post("", response_model=Material, status_code=status.HTTP_201_CREATED)
def create_material(
    body: MaterialCreate,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> Material:
    existing = session.exec(select(Material).where(Material.name == body.name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Material already exists")
    m = Material(name=body.name.strip(), unit=body.unit.strip(), low_stock_threshold=body.low_stock_threshold)
    session.add(m)
    session.commit()
    session.refresh(m)
    return m


@router.patch("/{material_id}", response_model=Material)
def update_material(
    material_id: int,
    body: MaterialUpdate,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> Material:
    m = session.get(Material, material_id)
    if not m:
        raise HTTPException(status_code=404, detail="Material not found")
    if body.name is not None:
        m.name = body.name.strip()
    if body.unit is not None:
        m.unit = body.unit.strip()
    if body.low_stock_threshold is not None:
        m.low_stock_threshold = body.low_stock_threshold
    session.add(m)
    session.commit()
    session.refresh(m)
    return m


@router.delete("/{material_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_material(
    material_id: int,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> None:
    m = session.get(Material, material_id)
    if not m:
        raise HTTPException(status_code=404, detail="Material not found")

    used = False
    if session.exec(select(PlannedMaterial.id).where(PlannedMaterial.material_id == material_id).limit(1)).first():
        used = True
    if session.exec(select(Delivery.id).where(Delivery.material_id == material_id).limit(1)).first():
        used = True
    if session.exec(select(MaterialUsage.id).where(MaterialUsage.material_id == material_id).limit(1)).first():
        used = True
    if used:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete: material is already used in planning/deliveries/usage. Edit the name/unit instead.",
        )

    session.delete(m)
    session.commit()

