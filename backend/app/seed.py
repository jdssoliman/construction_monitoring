from __future__ import annotations

from sqlmodel import Session, select

from .models import Role, User
from .security import hash_password
from .settings import settings


def seed_initial_admin(session: Session) -> None:
    existing = session.exec(select(User).where(User.username == settings.seed_admin_username)).first()
    if existing:
        return

    admin = User(
        username=settings.seed_admin_username,
        full_name=settings.seed_admin_full_name,
        role=Role.admin,
        password_hash=hash_password(settings.seed_admin_password),
        is_active=True,
    )
    session.add(admin)
    session.commit()

