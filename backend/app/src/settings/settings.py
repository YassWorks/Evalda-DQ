import os
from pathlib import Path


class Settings:
    """Centralized settings for DQJudge application."""

    SUPABASE_URL: str = os.getenv("SUPABASE_URL")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY")

    MAX_SUBMISSIONS_PER_TEAM: int = 20
    PREFIX: str = os.getenv("PREFIX", "~/app/.cache/dqjudge")

    DEFAULT_PATHS: dict = {"logs": str(Path(f"{PREFIX}/logs").expanduser())}

    ENV: str = os.getenv("ENV")

    SUBMISSIONS_BUCKET_NAME: str = os.getenv("SUBMISSIONS_BUCKET_NAME", "submissions")
    SIGNED_URL_EXPIRATION: int = int(os.getenv("SIGNED_URL_EXPIRATION", 500))

    # --- sandbox settings ---
    SANDBOX_IMAGE_NAME: str = os.getenv("SANDBOX_IMAGE_NAME", "dqjudge-verify")
    SANDBOX_TIMEOUT_SECONDS: int = int(os.getenv("SANDBOX_TIMEOUT_SECONDS", "30"))
    SANDBOX_MEM_LIMIT: str = os.getenv("SANDBOX_MEM_LIMIT", "128m")
    SANDBOX_CPU_QUOTA: int = int(
        os.getenv("SANDBOX_CPU_QUOTA", "50000")
    )  # --> half a core
    SHARED_VOL_NAME: str = os.getenv("SHARED_VOL_NAME", "submission_vault")
    SHARED_VOL_MOUNT_POINT: str = os.getenv(
        "SHARED_VOL_MOUNT_POINT", "/app/shared_temp"
    )

    # 100ms (docker default)
    CONTAINER_CPU_PERIOD: int = 100_000

    SANDBOX_TMPFS_SIZE: str = os.getenv("SANDBOX_TMPFS_SIZE", "50M")  # <-- 50 mb

    MAX_UPLOAD_SIZE: int = 50 * 1024 * 1024  # --> 50 mb
    CHUNK_SIZE: int = 1024 * 1024

    # --- redis settings ---
    REDIS_HOST: str = os.getenv("REDIS_HOST", "redis")
    REDIS_PORT: int = int(os.getenv("REDIS_PORT", 6379))
    REDIS_PASSWORD = os.getenv("REDIS_PASSWORD")

    REDIS_URL: str = f"redis://:{REDIS_PASSWORD}@{REDIS_HOST}:{REDIS_PORT}/0"

    JOB_CONCURRENCY: int = 5  # --> # jobs to run in prallel using celery


settings = Settings()
