import json
import os
from typing import Annotated, List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv(os.path.join(os.path.dirname(__file__), "../../.env"))


class Settings(BaseSettings):
    # ── Supabase ──────────────────────────────────────────────────────────────
    # No defaults — must be set via environment / .env file
    SUPABASE_URL: str
    SUPABASE_ANON_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str
    SUPABASE_JWT_SECRET: str

    # ── Database (Supabase PostgreSQL) ────────────────────────────────────────
    DATABASE_URL: str
    DATABASE_URL_SYNC: str = ""  # only Alembic uses it

    # ── Redis ─────────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # ── AI ────────────────────────────────────────────────────────────────────
    AI_PROVIDER: str = "anthropic"
    OPENAI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str

    # ── Firebase ──────────────────────────────────────────────────────────────
    FIREBASE_CREDENTIALS_PATH: str = "./firebase-credentials.json"

    # ── App ───────────────────────────────────────────────────────────────────
    APP_ENV: str = "development"
    # Shown on the public /privacy and /delete-account pages
    SUPPORT_EMAIL: str = ""
    DEVELOPER_NAME: str = ""
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    # Comma-separated list or JSON array. NoDecode leaves parsing to the validator.
    CORS_ORIGINS: Annotated[List[str], NoDecode] = Field(default=["http://localhost:3000", "http://localhost:8080"])

    @field_validator("*", mode="before")
    @classmethod
    def strip_quotes(cls, v):
        """.env files drop the quotes around a value; hosting dashboards keep them."""
        if isinstance(v, str):
            v = v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                return v[1:-1]
        return v

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            if v.strip().startswith("["):
                return json.loads(v)
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(__file__), "../../.env"),
        case_sensitive=True,
        extra="allow"
    )


# Create settings instance
settings = Settings()
