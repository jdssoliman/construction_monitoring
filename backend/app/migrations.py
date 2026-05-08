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
    dialect = getattr(getattr(session.get_bind(), "dialect", None), "name", None)
    if dialect == "sqlite":
        row = session.connection().execute(
            text("SELECT name FROM sqlite_master WHERE type='table' AND name = :name"),
            {"name": name},
        ).first()
        return row is not None
    # Postgres / others: information_schema
    row = session.connection().execute(
        text(
            """
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = :name
            """
        ),
        {"name": name},
    ).first()
    return row is not None


def _column_exists(session: Session, table: str, column: str) -> bool:
    dialect = getattr(getattr(session.get_bind(), "dialect", None), "name", None)
    if dialect == "sqlite":
        rows = session.connection().execute(text(f"PRAGMA table_info({table})")).fetchall()
        # PRAGMA table_info returns rows like: (cid, name, type, notnull, dflt_value, pk)
        return any(r[1] == column for r in rows)
    row = session.connection().execute(
        text(
            """
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = :table AND column_name = :column
            """
        ),
        {"table": table, "column": column},
    ).first()
    return row is not None


def _ensure_project_table(session: Session) -> None:
    if _table_exists(session, "project"):
        return
    # On Postgres, `create_all()` should have created this already; this is a fallback.
    dialect = getattr(getattr(session.get_bind(), "dialect", None), "name", None)
    if dialect == "sqlite":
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
    dialect = getattr(getattr(session.get_bind(), "dialect", None), "name", None)
    if dialect == "postgresql":
        session.exec(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS project_id INTEGER"))
    else:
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

    # We run a lightweight "add missing columns/tables" migration for both SQLite and Postgres.
    # `SQLModel.metadata.create_all()` does NOT add columns to existing tables.

    _ensure_project_table(session)
    default_id = _ensure_default_project(session) if _table_exists(session, "project") else 0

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
        # Backfill only makes sense for SQLite legacy DBs that had NULLs.
        if _is_sqlite(session) and default_id:
            _backfill_project_id(session, table, default_id)

    # Costing fields (SQLite-only ALTERs)
    dialect = getattr(getattr(session.get_bind(), "dialect", None), "name", None)
    if _table_exists(session, "plannedmaterial") and not _column_exists(session, "plannedmaterial", "unit_cost"):
        if dialect == "postgresql":
            session.exec(text("ALTER TABLE plannedmaterial ADD COLUMN IF NOT EXISTS unit_cost DOUBLE PRECISION"))
        else:
            session.exec(text("ALTER TABLE plannedmaterial ADD COLUMN unit_cost FLOAT"))
        session.commit()
    if _table_exists(session, "delivery") and not _column_exists(session, "delivery", "unit_cost"):
        if dialect == "postgresql":
            session.exec(text("ALTER TABLE delivery ADD COLUMN IF NOT EXISTS unit_cost DOUBLE PRECISION"))
        else:
            session.exec(text("ALTER TABLE delivery ADD COLUMN unit_cost FLOAT"))
        session.commit()

    # Evidence URLs (deliveries + usage)
    if _table_exists(session, "delivery") and not _column_exists(session, "delivery", "receipt_url"):
        if dialect == "postgresql":
            session.exec(text("ALTER TABLE delivery ADD COLUMN IF NOT EXISTS receipt_url VARCHAR DEFAULT ''"))
        else:
            session.exec(text("ALTER TABLE delivery ADD COLUMN receipt_url VARCHAR"))
        session.commit()
    if _table_exists(session, "delivery") and not _column_exists(session, "delivery", "photo_url"):
        if dialect == "postgresql":
            session.exec(text("ALTER TABLE delivery ADD COLUMN IF NOT EXISTS photo_url VARCHAR DEFAULT ''"))
        else:
            session.exec(text("ALTER TABLE delivery ADD COLUMN photo_url VARCHAR"))
        session.commit()
    if _table_exists(session, "materialusage") and not _column_exists(session, "materialusage", "evidence_url"):
        if dialect == "postgresql":
            session.exec(text("ALTER TABLE materialusage ADD COLUMN IF NOT EXISTS evidence_url VARCHAR DEFAULT ''"))
        else:
            session.exec(text("ALTER TABLE materialusage ADD COLUMN evidence_url VARCHAR"))
        session.commit()

