from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from sqlmodel import Session

from .db import create_db_and_tables, engine
from .migrations import run_startup_migrations
from .projects_bootstrap import ensure_default_project
from .demo_seed import seed_demo_data
from .routers.auth import router as auth_router
from .routers.dashboard import router as dashboard_router
from .routers.deliveries import router as deliveries_router
from .routers.materials import router as materials_router
from .routers.planning import router as planning_router
from .routers.projects import router as projects_router
from .routers.reports import router as reports_router
from .routers.usage import router as usage_router
from .routers.users import router as users_router
from .seed import seed_initial_admin
from .settings import settings


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name)

    origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
    cors_kwargs = dict(
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    # Local dev only (SQLite). Hosted deploys with Neon use production CORS even if ENV=dev.
    use_dev_cors = settings.env == "dev" and settings.database_url.startswith("sqlite")
    if use_dev_cors:
        app.add_middleware(
            CORSMiddleware,
            allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
            **cors_kwargs,
        )
    else:
        # Production: explicit origins (CORS_ORIGINS) + Vercel preview/production URLs.
        # Never use allow_origins=["*"] with credentials — browsers block it.
        prod_cors: dict = {**cors_kwargs, "allow_origins": origins}
        if settings.cors_origin_regex.strip():
            prod_cors["allow_origin_regex"] = settings.cors_origin_regex.strip()
        app.add_middleware(CORSMiddleware, **prod_cors)

    @app.get("/")
    def root() -> dict[str, str]:
        return {
            "status": "ok",
            "service": settings.app_name,
            "health": "/health",
            "docs": "/docs",
        }

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.on_event("startup")
    def _startup() -> None:
        create_db_and_tables()
        with Session(engine) as session:
            run_startup_migrations(session)
            ensure_default_project(session)
            seed_initial_admin(session)
            seed_demo_data(session)

    app.include_router(auth_router)
    app.include_router(projects_router)
    app.include_router(materials_router)
    app.include_router(planning_router)
    app.include_router(deliveries_router)
    app.include_router(usage_router)
    app.include_router(dashboard_router)
    app.include_router(reports_router)
    app.include_router(users_router)

    return app


app = create_app()

