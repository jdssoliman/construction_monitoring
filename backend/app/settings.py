from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_ignore_empty=True, extra="ignore")

    app_name: str = "Construction Monitoring API"
    env: str = "dev"

    database_url: str = "sqlite:///./construction_monitoring.sqlite3"

    # Dev default only; override in .env for anything real.
    jwt_secret: str = "CHANGE_ME_DEV_SECRET"
    jwt_algorithm: str = "HS256"
    access_token_exp_minutes: int = 60 * 12

    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174"
    )
    # Extra allowed origins in production (regex). Default covers all *.vercel.app deploys.
    cors_origin_regex: str = r"https://.*\.vercel\.app"

    seed_admin_username: str = "APSoliman"
    seed_admin_password: str = "APSoliman07071955"
    seed_admin_full_name: str = "APSoliman"


settings = Settings()

