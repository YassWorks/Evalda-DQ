import os
from pathlib import Path


class Settings:
    """Centralized settings for DQJudge application."""

    MAX_SUBMISSIONS_PER_TEAM = 20
    PREFIX = "~/app/.cache/dqjudge"

    DEFAULT_PATHS = {"logs": str(Path(f"{PREFIX}/logs").expanduser())}

    ENV = os.getenv("ENV")

    SUBMISSIONS_BUCKET_NAME = os.getenv("SUBMISSIONS_BUCKET_NAME", "submissions")
    SIGNED_URL_EXPIRATION = int(os.getenv("SIGNED_URL_EXPIRATION", 500))

    # --- sandbox settings ---
    SANDBOX_IMAGE_NAME = os.getenv("SANDBOX_IMAGE_NAME", "dqjudge-verify")
    SANDBOX_TIMEOUT_SECONDS = int(os.getenv("SANDBOX_TIMEOUT_SECONDS", "30"))
    SANDBOX_MEM_LIMIT = os.getenv("SANDBOX_MEM_LIMIT", "128m")
    SANDBOX_CPU_QUOTA = int(os.getenv("SANDBOX_CPU_QUOTA", "50000"))  # --> half a core
    SHARED_VOL_NAME = os.getenv("SHARED_VOL_NAME", "submission_vault")
    SHARED_VOL_MOUNT_POINT = os.getenv("SHARED_VOL_MOUNT_POINT", "/app/shared_temp")

    # 100ms (docker default)
    CONTAINER_CPU_PERIOD = 100_000

    MAX_UPLOAD_SIZE = 50 * 1024 * 1024  # --> 50 mb
    CHUNK_SIZE = 1024 * 1024


settings = Settings()
