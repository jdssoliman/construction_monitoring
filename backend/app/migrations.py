from __future__ import annotations

from sqlalchemy import text
from sqlmodel import Session


def _is_sqlite(session: Session) -> bool:
    try:
        bind = session.get_bind()
        name = getattr(getattr(bind, "dialect", None), "name", None)
        return name == "sqlite"
    except Exception:
        return False


def _table_exists(session: Session, name: str) -> bool:
    row = session.connection().execute(
        text("SELECT name FROM sqlite_master WHERE type='table' AND name = :name"),
        {"name": name},
    ).first()
    return row is not None


def _column_exists(session: Session, table: str, column: str) -> bool:
    rows = session.connection().execute(text(f"PRAGMA table_info({table})")).fetchall()
    # PRAGMA table_info returns rows like: (cid, name, type, notnull, dflt_value, pk)
    return any(r[1] == column for r in rows)


def _ensure_project_table(session: Session) -> None:
    if _table_exists(session, "project"):
        return
    session.exec(
        text(
            """
            CREATE TABLE project (
              id INTEGER PRIMARY KEY,
              slug VARCHAR NOT NULL UNIQUE,
              name VARCHAR NOT NULL,
              location VARCHAR,
              original_total_contract_price FLOAT,
              start_date DATE,
              target_end_date DATE,
              created_at DATETIME
            )
            """
        )
    )
    session.commit()


def _ensure_default_project(session: Session) -> int:
    row = session.connection().execute(text("SELECT id FROM project WHERE slug = 'default'")).first()
    if row is not None:
        return int(row[0])
    session.exec(
        text("INSERT INTO project (slug, name, created_at) VALUES ('default', 'Default', CURRENT_TIMESTAMP)")
    )
    session.commit()
    row2 = session.connection().execute(text("SELECT id FROM project WHERE slug = 'default'")).first()
    return int(row2[0])


def _add_project_id_column_if_missing(session: Session, table: str) -> None:
    if not _table_exists(session, table):
        return
    if _column_exists(session, table, "project_id"):
        return
    session.exec(text(f"ALTER TABLE {table} ADD COLUMN project_id INTEGER"))
    session.commit()


def _backfill_project_id(session: Session, table: str, default_project_id: int) -> None:
    if not _table_exists(session, table):
        return
    if not _column_exists(session, table, "project_id"):
        return
    session.connection().execute(
        text(f"UPDATE {table} SET project_id = :pid WHERE project_id IS NULL"),
        {"pid": default_project_id},
    )
    session.commit()


def run_startup_migrations(session: Session) -> None:
    """
    Lightweight SQLite migration for v1 -> multi-project:
    - create project table if missing
    - ensure 'default' project exists
    - add project_id column to existing tables if missing
    - backfill existing rows to the default project
    """

    if not _is_sqlite(session):
        return

    _ensure_project_table(session)
    default_id = _ensure_default_project(session)

    # Add new project columns for older DBs created before they existed.
    for col_def in (
        ("location", "VARCHAR"),
        ("original_total_contract_price", "FLOAT"),
        ("start_date", "DATE"),
        ("target_end_date", "DATE"),
    ):
        col, typ = col_def
        if _table_exists(session, "project") and not _column_exists(session, "project", col):
            session.exec(text(f"ALTER TABLE project ADD COLUMN {col} {typ}"))
            session.commit()

    # Create variation order table if missing.
    if not _table_exists(session, "variationorder"):
        session.exec(
            text(
                """
                CREATE TABLE variationorder (
                  id INTEGER PRIMARY KEY,
                  project_id INTEGER NOT NULL,
                  name VARCHAR NOT NULL,
                  cost FLOAT,
                  created_at DATETIME
                )
                """
            )
        )
        session.commit()

    for table in ("plannedmaterial", "delivery", "materialusage", "projectbudget"):
        _add_project_id_column_if_missing(session, table)
        _backfill_project_id(session, table, default_id)

    # Costing fields (SQLite-only ALTERs)
    if _table_exists(session, "plannedmaterial") and not _column_exists(session, "plannedmaterial", "unit_cost"):
        session.exec(text("ALTER TABLE plannedmaterial ADD COLUMN unit_cost FLOAT"))
        session.commit()
    if _table_exists(session, "delivery") and not _column_exists(session, "delivery", "unit_cost"):
        session.exec(text("ALTER TABLE delivery ADD COLUMN unit_cost FLOAT"))
        session.commit()

    # Delivery attachments table (evidence photos / receipts)
    if not _table_exists(session, "deliveryattachment"):
        session.exec(
            text(
                """
                CREATE TABLE deliveryattachment (
                  id INTEGER PRIMARY KEY,
                  delivery_id INTEGER NOT NULL,
                  filename VARCHAR NOT NULL,
                  url VARCHAR NOT NULL,
                  created_at DATETIME
                )
                """
            )
        )
        session.commit()

    # Usage attachments table (evidence photos)
    if not _table_exists(session, "usageattachment"):
        session.exec(
            text(
                """
                CREATE TABLE usageattachment (
                  id INTEGER PRIMARY KEY,
                  usage_id INTEGER NOT NULL,
                  filename VARCHAR NOT NULL,
                  url VARCHAR NOT NULL,
                  created_at DATETIME
                )
                """
            )
        )
        session.commit()

