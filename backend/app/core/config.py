from pydantic_settings import BaseSettings
from pydantic import field_validator, Field
from typing import List
import os


class Settings(BaseSettings):
    # ── Supabase ──────────────────────────────────────────────────────────────
    SUPABASE_URL: str = "https://vjvtjxbgyaeqyumcdfkg.supabase.co"
    SUPABASE_ANON_KEY: str = "test"
    SUPABASE_SERVICE_ROLE_KEY: str = "test"
    SUPABASE_JWT_SECRET: str = "test-secret"

    # ── Database (Supabase PostgreSQL) ────────────────────────────────────────
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/postgres"
    DATABASE_URL_SYNC: str = "postgresql://postgres:password@localhost:5432/postgres"

    # ── Redis ─────────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # ── AI ────────────────────────────────────────────────────────────────────
    AI_PROVIDER: str = "anthropic"
    OPENAI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""

    # ── Firebase ──────────────────────────────────────────────────────────────
    FIREBASE_CREDENTIALS_PATH: str = "./firebase-credentials.json"

    # ── App ───────────────────────────────────────────────────────────────────
    APP_ENV: str = "development"
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    CORS_ORIGINS: List[str] = Field(default=["http://localhost:3000", "http://localhost:8080"])

    # Removed validator temporarily to debug the issue

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "allow"


# Create settings instance
settings = Settings()
