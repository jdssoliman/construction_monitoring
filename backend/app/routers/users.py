from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..deps import require_roles
from ..models import Project, Role, User, UserProjectAccess
from ..security import hash_password

router = APIRouter(prefix="/users", tags=["users"])


class UserCreate(BaseModel):
    username: str
    password: str
    full_name: str = ""
    role: Role = Role.management


class UserUpdate(BaseModel):
    full_name: str | None = None
    role: Role | None = None
    is_active: bool | None = None
    password: str | None = None


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: Role
    is_active: bool
    created_at: str | None = None
    project_slugs: list[str] = []


@router.get("", response_model=list[UserOut])
def list_users(
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> list[UserOut]:
    rows = session.exec(select(User).order_by(User.username, User.id)).all()

    links = session.exec(select(UserProjectAccess)).all()
    project_ids = sorted({l.project_id for l in links})
    projects = (
        session.exec(select(Project).where(Project.id.in_(project_ids))).all() if project_ids else []
    )
    project_slug_by_id = {p.id: p.slug for p in projects if p.id is not None}
    slugs_by_user_id: dict[int, list[str]] = {}
    for l in links:
        slug = project_slug_by_id.get(l.project_id)
        if not slug:
            continue
        slugs_by_user_id.setdefault(l.user_id, []).append(slug)
    for uid in slugs_by_user_id:
        slugs_by_user_id[uid] = sorted(set(slugs_by_user_id[uid]))

    return [
        UserOut(
            id=u.id or 0,
            username=u.username,
            full_name=u.full_name,
            role=u.role,
            is_active=u.is_active,
            created_at=u.created_at.isoformat() if getattr(u, "created_at", None) else None,
            project_slugs=slugs_by_user_id.get(u.id or 0, []) if u.role != Role.admin else [],
        )
        for u in rows
    ]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    body: UserCreate,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> UserOut:
    username = (body.username or "").strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required")
    if not body.password or len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    existing = session.exec(select(User).where(User.username == username)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    u = User(
        username=username,
        full_name=(body.full_name or "").strip(),
        role=body.role,
        password_hash=hash_password(body.password),
        is_active=True,
    )
    session.add(u)
    session.commit()
    session.refresh(u)
    return UserOut(
        id=u.id or 0,
        username=u.username,
        full_name=u.full_name,
        role=u.role,
        is_active=u.is_active,
        created_at=u.created_at.isoformat() if getattr(u, "created_at", None) else None,
    )


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    body: UserUpdate,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> UserOut:
    u = session.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found")

    if body.full_name is not None:
        u.full_name = body.full_name.strip()
    if body.role is not None:
        u.role = body.role
    if body.is_active is not None:
        u.is_active = bool(body.is_active)
    if body.password is not None:
        if len(body.password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        u.password_hash = hash_password(body.password)

    session.add(u)
    session.commit()
    session.refresh(u)
    return UserOut(
        id=u.id or 0,
        username=u.username,
        full_name=u.full_name,
        role=u.role,
        is_active=u.is_active,
        created_at=u.created_at.isoformat() if getattr(u, "created_at", None) else None,
    )


class UserProjectsUpdate(BaseModel):
    project_slugs: list[str] = []


@router.get("/{user_id}/projects", response_model=list[dict])
def list_user_projects(
    user_id: int,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> list[dict]:
    u = session.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    links = session.exec(select(UserProjectAccess).where(UserProjectAccess.user_id == user_id)).all()
    if not links:
        return []
    project_ids = [l.project_id for l in links]
    projects = session.exec(select(Project).where(Project.id.in_(project_ids)).order_by(Project.name, Project.id)).all()
    return [{"id": p.id, "slug": p.slug, "name": p.name} for p in projects]


@router.put("/{user_id}/projects", response_model=list[dict])
def set_user_projects(
    user_id: int,
    body: UserProjectsUpdate,
    session: Session = Depends(get_session),
    _user=Depends(require_roles(Role.admin)),
) -> list[dict]:
    u = session.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found")

    slugs = [s.strip() for s in (body.project_slugs or []) if s and s.strip()]
    if u.role != Role.admin and not slugs:
        # Non-admin with no projects would be locked out of project pages.
        raise HTTPException(status_code=400, detail="Non-admin users must have at least one project")

    # Clear existing links
    existing = session.exec(select(UserProjectAccess).where(UserProjectAccess.user_id == user_id)).all()
    for l in existing:
        session.delete(l)
    session.commit()

    if not slugs:
        return []

    projects = session.exec(select(Project).where(Project.slug.in_(slugs))).all()
    found = {p.slug for p in projects}
    missing = [s for s in slugs if s not in found]
    if missing:
        raise HTTPException(status_code=400, detail=f"Unknown project(s): {', '.join(missing)}")

    for p in projects:
        if p.id is None:
            continue
        session.add(UserProjectAccess(user_id=user_id, project_id=p.id))
    session.commit()
    return [{"id": p.id, "slug": p.slug, "name": p.name} for p in projects]


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    session: Session = Depends(get_session),
    current_user=Depends(require_roles(Role.admin)),
) -> None:
    if current_user.id == user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    u = session.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    # Remove project access links first.
    links = session.exec(select(UserProjectAccess).where(UserProjectAccess.user_id == user_id)).all()
    for l in links:
        session.delete(l)
    session.commit()
    session.delete(u)
    session.commit()

