from __future__ import annotations

from datetime import date

from sqlmodel import Session, select

from .models import Delivery, DeliveryStatus, Material, PlannedMaterial, Project


def seed_demo_data(session: Session) -> None:
    """
    Minimal demo data so the new costing + evidence UI is immediately viewable.
    Runs safely multiple times (idempotent-ish); only seeds if there are no deliveries yet.
    """
    any_delivery = session.exec(select(Delivery.id).limit(1)).first()
    if any_delivery is not None:
        return

    # Ensure projects exist
    default = session.exec(select(Project).where(Project.slug == "default")).first()
    if not default:
        default = Project(slug="default", name="Default")
        session.add(default)
        session.commit()
        session.refresh(default)

    p1 = session.exec(select(Project).where(Project.slug == "project-1")).first()
    if not p1:
        p1 = Project(
            slug="project-1",
            name="Project #1",
            location="Demo Location",
            original_total_contract_price=1_250_000.0,
            start_date=date.today(),
            target_end_date=None,
        )
        session.add(p1)
        session.commit()
        session.refresh(p1)

    # Materials
    materials = session.exec(select(Material).order_by(Material.id)).all()
    if not materials:
        session.add_all(
            [
                Material(name="Cement", unit="bag", low_stock_threshold=20),
                Material(name="Steel Rebar", unit="ton", low_stock_threshold=1),
                Material(name="Sand", unit="m3", low_stock_threshold=5),
            ]
        )
        session.commit()
        materials = session.exec(select(Material).order_by(Material.id)).all()

    by_name = {m.name: m for m in materials}
    cement = by_name["Cement"]
    rebar = by_name["Steel Rebar"]
    sand = by_name["Sand"]

    # Planning (unit cost as planned)
    for proj, plan in (
        (default, [(cement, 500, 5.75), (rebar, 12, 820.0), (sand, 150, 18.5)]),
        (p1, [(cement, 900, 5.6), (rebar, 20, 800.0), (sand, 240, 17.9)]),
    ):
        for mat, qty, cost in plan:
            existing = session.exec(
                select(PlannedMaterial).where(PlannedMaterial.project_id == proj.id, PlannedMaterial.material_id == mat.id)
            ).first()
            if existing:
                existing.planned_quantity = float(qty)
                existing.unit_cost = float(cost)
                session.add(existing)
            else:
                session.add(
                    PlannedMaterial(
                        project_id=proj.id or 0,
                        material_id=mat.id or 0,
                        planned_quantity=float(qty),
                        unit_cost=float(cost),
                    )
                )
        session.commit()

    # Deliveries (unit cost as per DR) + evidence URLs (Google Drive links)
    demo_deliveries = [
        (default, cement, 120, 5.9, "Supplier A"),
        (default, rebar, 2.5, 835.0, "Supplier B"),
        (p1, cement, 200, 5.7, "Supplier A"),
        (p1, sand, 40, 18.2, "Supplier C"),
    ]

    for proj, mat, qty, unit_cost, supplier in demo_deliveries:
        # Placeholder URLs (replace with real links)
        receipt_url = "https://drive.google.com/"
        photo_url = "https://drive.google.com/"
        d = Delivery(
            project_id=proj.id or 0,
            material_id=mat.id or 0,
            delivery_date=date.today(),
            quantity=float(qty),
            unit_cost=float(unit_cost),
            receipt_url=receipt_url,
            photo_url=photo_url,
            supplier=supplier,
            status=DeliveryStatus.delivered,
            notes="Demo seeded delivery",
        )
        session.add(d)
        session.commit()
        session.refresh(d)

