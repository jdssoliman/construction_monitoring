from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from sqlalchemy import func
from sqlmodel import Session, select

from .models import Delivery, DeliveryStatus, Material, MaterialUsage, PlannedMaterial


@dataclass(frozen=True)
class MaterialRollup:
    material_id: int
    name: str
    unit: str
    planned_quantity: float
    delivered_quantity: float
    consumed_quantity: float
    on_hand_quantity: float
    remaining_to_deliver: float
    variance_to_plan: float


def _sum_delivered(session: Session, project_id: int, material_id: int) -> float:
    stmt = (
        select(func.coalesce(func.sum(Delivery.quantity), 0.0))
        .where(Delivery.project_id == project_id)
        .where(Delivery.material_id == material_id)
        .where(Delivery.status == DeliveryStatus.delivered)
    )
    return float(session.exec(stmt).one())


def _sum_consumed(session: Session, project_id: int, material_id: int) -> float:
    stmt = select(func.coalesce(func.sum(MaterialUsage.quantity_used), 0.0)).where(
        MaterialUsage.project_id == project_id, MaterialUsage.material_id == material_id
    )
    return float(session.exec(stmt).one())


def _planned_qty(session: Session, project_id: int, material_id: int) -> float:
    stmt = select(func.coalesce(func.sum(PlannedMaterial.planned_quantity), 0.0)).where(
        PlannedMaterial.project_id == project_id, PlannedMaterial.material_id == material_id
    )
    return float(session.exec(stmt).one())


def rollup_all_materials(session: Session, project_id: int) -> list[MaterialRollup]:
    materials = session.exec(select(Material).order_by(Material.name)).all()
    out: list[MaterialRollup] = []
    for m in materials:
        planned = _planned_qty(session, project_id, m.id) if m.id is not None else 0.0
        delivered = _sum_delivered(session, project_id, m.id) if m.id is not None else 0.0
        consumed = _sum_consumed(session, project_id, m.id) if m.id is not None else 0.0
        on_hand = delivered - consumed
        remaining_to_deliver = planned - delivered
        variance_to_plan = delivered - planned
        out.append(
            MaterialRollup(
                material_id=m.id or 0,
                name=m.name,
                unit=m.unit,
                planned_quantity=planned,
                delivered_quantity=delivered,
                consumed_quantity=consumed,
                on_hand_quantity=on_hand,
                remaining_to_deliver=remaining_to_deliver,
                variance_to_plan=variance_to_plan,
            )
        )
    return out


def deliveries_by_day(
    session: Session, project_id: int, start: date | None = None, end: date | None = None
) -> list[dict]:
    stmt = (
        select(Delivery.delivery_date, func.coalesce(func.sum(Delivery.quantity), 0.0))
        .where(Delivery.project_id == project_id)
        .where(Delivery.status == DeliveryStatus.delivered)
        .group_by(Delivery.delivery_date)
        .order_by(Delivery.delivery_date)
    )
    if start:
        stmt = stmt.where(Delivery.delivery_date >= start)
    if end:
        stmt = stmt.where(Delivery.delivery_date <= end)
    rows = session.exec(stmt).all()
    return [{"date": d.isoformat(), "delivered_quantity": float(q)} for d, q in rows]


def usage_by_day(session: Session, project_id: int, start: date | None = None, end: date | None = None) -> list[dict]:
    stmt = (
        select(MaterialUsage.usage_date, func.coalesce(func.sum(MaterialUsage.quantity_used), 0.0))
        .where(MaterialUsage.project_id == project_id)
        .group_by(MaterialUsage.usage_date)
        .order_by(MaterialUsage.usage_date)
    )
    if start:
        stmt = stmt.where(MaterialUsage.usage_date >= start)
    if end:
        stmt = stmt.where(MaterialUsage.usage_date <= end)
    rows = session.exec(stmt).all()
    return [{"date": d.isoformat(), "consumed_quantity": float(q)} for d, q in rows]

