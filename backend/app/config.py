"""Application settings.

Values are read from environment variables, or from a `.env` file in the
directory you start the server from. Nothing secret is hard-coded here.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Inventory Studio API"
    database_url: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/inventory_studio"
    # JSON list in the env file, e.g. CORS_ORIGINS=["http://localhost:3000"]
    cors_origins: list[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    """Build settings once and reuse them (reading .env on every request is wasteful)."""
    return Settings()
