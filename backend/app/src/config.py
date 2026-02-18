"""
Centralised, type-safe configuration loaded from environment variables.
Uses pydantic-settings so every value is validated at startup.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Supabase ────────────────────────────────────────────
    supabase_url: str
    supabase_service_role_key: str
    supabase_jwt_secret: str
    supabase_bucket_name: str = "submissions"

    # ── Redis ───────────────────────────────────────────────
    redis_url: str = "redis://localhost:6379/0"

    # ── Submission limits ───────────────────────────────────
    max_zip_size_mb: int = 50
    rate_limit_seconds: int = 60

    # ── CORS ────────────────────────────────────────────────
    frontend_url: str = "http://localhost:3000"

    @property
    def max_zip_size_bytes(self) -> int:
        return self.max_zip_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings singleton."""
    return Settings()  # type: ignore[call-arg]
