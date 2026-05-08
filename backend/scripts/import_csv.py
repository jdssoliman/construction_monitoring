from __future__ import annotations

import csv
from datetime import date
from pathlib import Path

import sys

from sqlmodel import Session, select

# Allow running as `python backend/scripts/import_csv.py` from repo root.
REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from backend.app.db import create_db_and_tables, engine  # noqa: E402
from backend.app.models import Delivery, DeliveryStatus, Material, MaterialUsage, PlannedMaterial, Project  # noqa: E402


def _parse_date(s: str) -> date | None:
    s = (s or "").strip()
    if not s:
        return None
    return date.fromisoformat(s)


def get_or_create_material(session: Session, name: str, unit: str = "unit", low_stock_threshold: float = 0.0) -> Material:
    name = name.strip()
    existing = session.exec(select(Material).where(Material.name == name)).first()
    if existing:
        return existing
    m = Material(name=name, unit=unit.strip() or "unit", low_stock_threshold=float(low_stock_threshold or 0.0))
    session.add(m)
    session.commit()
    session.refresh(m)
    return m


def get_or_create_default_project(session: Session) -> Project:
    existing = session.exec(select(Project).where(Project.slug == "default")).first()
    if existing:
        return existing
    p = Project(slug="default", name="Default")
    session.add(p)
    session.commit()
    session.refresh(p)
    return p


def import_materials(session: Session, path: Path) -> None:
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            get_or_create_material(
                session,
                name=row["name"],
                unit=row.get("unit", "unit"),
                low_stock_threshold=float(row.get("low_stock_threshold") or 0.0),
            )


def import_planning(session: Session, path: Path, project_id: int) -> None:
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            m = get_or_create_material(session, name=row["material"], unit="unit")
            existing = session.exec(
                select(PlannedMaterial).where(
                    PlannedMaterial.project_id == project_id,
                    PlannedMaterial.material_id == m.id,
                )
            ).first()
            if existing:
                existing.planned_quantity = float(row["planned_quantity"])
                existing.planned_start = _parse_date(row.get("planned_start", ""))
                existing.planned_end = _parse_date(row.get("planned_end", ""))
                session.add(existing)
            else:
                session.add(
                    PlannedMaterial(
                        project_id=project_id,
                        material_id=m.id,
                        planned_quantity=float(row["planned_quantity"]),
                        planned_start=_parse_date(row.get("planned_start", "")),
                        planned_end=_parse_date(row.get("planned_end", "")),
                    )
                )
        session.commit()


def import_deliveries(session: Session, path: Path, project_id: int) -> None:
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            m = get_or_create_material(session, name=row["material"], unit="unit")
            session.add(
                Delivery(
                    project_id=project_id,
                    material_id=m.id,
                    delivery_date=date.fromisoformat(row["delivery_date"]),
                    quantity=float(row["quantity"]),
                    supplier=(row.get("supplier") or "").strip(),
                    status=DeliveryStatus((row.get("status") or "delivered").strip()),
                    notes=(row.get("notes") or "").strip(),
                )
            )
        session.commit()


def import_usage(session: Session, path: Path, project_id: int) -> None:
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            m = get_or_create_material(session, name=row["material"], unit="unit")
            session.add(
                MaterialUsage(
                    project_id=project_id,
                    material_id=m.id,
                    usage_date=date.fromisoformat(row["usage_date"]),
                    quantity_used=float(row["quantity_used"]),
                    notes=(row.get("notes") or "").strip(),
                )
            )
        session.commit()


def main() -> None:
    data_dir = REPO_ROOT / "sample_data"

    create_db_and_tables()
    with Session(engine) as session:
        project = get_or_create_default_project(session)
        import_materials(session, data_dir / "materials.csv")
        import_planning(session, data_dir / "planning.csv", project_id=project.id or 0)
        import_deliveries(session, data_dir / "deliveries.csv", project_id=project.id or 0)
        import_usage(session, data_dir / "usage.csv", project_id=project.id or 0)

    print("Imported sample CSVs into construction_monitoring.sqlite3")


if __name__ == "__main__":
    main()

