from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlmodel import Session, select

from .db import get_session
from .models import Project, Role, User, UserProjectAccess
from .security import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_current_user(session: Session = Depends(get_session), token: str = Depends(oauth2_scheme)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(token)
        username = payload.get("sub")
        if not username:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = session.exec(select(User).where(User.username == username)).first()
    if not user or not user.is_active:
        raise credentials_exception
    return user


def require_roles(*allowed: Role):
    def _dep(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user

    return _dep


def get_project_by_slug(project_slug: str, session: Session) -> Project:
    project = session.exec(select(Project).where(Project.slug == project_slug)).first()
    if not project or project.id is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


def require_project_access(project_slug: str, session: Session, user: User) -> Project:
    project = get_project_by_slug(project_slug, session)
    if user.role == Role.admin:
        return project
    access = session.exec(
        select(UserProjectAccess).where(
            UserProjectAccess.user_id == (user.id or 0),
            UserProjectAccess.project_id == project.id,
        )
    ).first()
    if not access:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No access to this project")
    return project

