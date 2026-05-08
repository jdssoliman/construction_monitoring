from __future__ import annotations

from sqlmodel import Session, select

from .models import Role, User
from .security import hash_password
from .settings import settings


def seed_initial_admin(session: Session) -> None:
    desired_username = settings.seed_admin_username.strip()
    if not desired_username:
        return

    existing_desired = session.exec(select(User).where(User.username == desired_username)).first()
    if existing_desired:
        # Ensure the seeded admin always has the expected properties (including password).
        existing_desired.full_name = settings.seed_admin_full_name
        existing_desired.role = Role.admin
        existing_desired.is_active = True
        existing_desired.password_hash = hash_password(settings.seed_admin_password)
        session.add(existing_desired)
        session.commit()
        return

    # Disable legacy dev admin if present (admin/admin123).
    legacy = session.exec(select(User).where(User.username == "admin")).first()
    if legacy:
        legacy.is_active = False
        session.add(legacy)
        session.commit()

    admin_user = User(
        username=desired_username,
        full_name=settings.seed_admin_full_name,
        role=Role.admin,
        password_hash=hash_password(settings.seed_admin_password),
        is_active=True,
    )
    session.add(admin_user)
    session.commit()

