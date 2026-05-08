from __future__ import annotations

from sqlmodel import Session, select

from .models import Project


def ensure_default_project(session: Session) -> None:
    existing = session.exec(select(Project).where(Project.slug == "default")).first()
    if existing:
        return
    session.add(Project(slug="default", name="Default"))
    session.commit()

