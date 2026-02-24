import os
from pathlib import Path


class Settings:
    """Centralized settings for DQJudge application."""

    SUPABASE_URL: str = os.getenv("SUPABASE_URL")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY")
    SUPABASE_JWT_SECRET: str = os.getenv("SUPABASE_JWT_SECRET", "")

    ADMIN_EMAIL: str = os.getenv("ADMIN_EMAIL")
    ADMIN_PASSWORD: str = os.getenv("ADMIN_PASSWORD")

    MAX_SUBMISSIONS_PER_TEAM: int = 20
    PREFIX: str = "~/app/.cache/dqjudge"

    DEFAULT_PATHS: dict = {"logs": str(Path(f"{PREFIX}/logs").expanduser())}

    ENV: str = os.getenv("ENV")

    SUBMISSIONS_BUCKET_NAME: str = os.getenv("SUBMISSIONS_BUCKET_NAME", "submissions")

    # ---------------------------------------------------
    # ----------------- Docker settings -----------------
    # ---------------------------------------------------

    CONTAINER_CPU_PERIOD: int = 100_000

    # --- security check settings ---
    SANDBOX_IMAGE_NAME: str = os.getenv("SANDBOX_IMAGE_NAME", "dqjudge-verify")
    SANDBOX_TIMEOUT_SECONDS: int = int(os.getenv("SANDBOX_TIMEOUT_SECONDS", "30"))
    SANDBOX_MEM_LIMIT: str = os.getenv("SANDBOX_MEM_LIMIT", "128m")
    SANDBOX_CPU_QUOTA: int = int(
        os.getenv("SANDBOX_CPU_QUOTA", "50000")
    )  # --> half a core

    SUBMISSIONS_PATH: str = os.getenv("SUBMISSIONS_PATH", "/mnt/submissions")
    SUBMISSIONS_VOLUME_NAME: str = os.getenv(
        "SUBMISSIONS_VOLUME_NAME", "submissions_vol"
    )

    SUBMISSIONS_TMPFS_SIZE: str = os.getenv("SUBMISSIONS_TMPFS_SIZE", "1G")

    # ---------------------------------------------------

    # --- judging pipeline settings ---
    JUDGE_IMAGE_NAME: str = os.getenv("JUDGE_IMAGE_NAME", "dqjudge-judge")
    JUDGE_TIMEOUT_SECONDS: int = int(os.getenv("JUDGE_TIMEOUT_SECONDS", "120"))
    JUDGE_MEM_LIMIT: str = os.getenv("JUDGE_MEM_LIMIT", "1g")
    JUDGE_CPU_QUOTA: int = int(os.getenv("JUDGE_CPU_QUOTA", "100000"))  # --> 1 core

    EXTRACTOR_IMAGE_NAME: str = os.getenv(
        "EXTRACTOR_IMAGE_NAME", "python:3.10-slim-bookworm"
    )

    JUDGING_PATH: str = os.getenv("JUDGING_PATH", "/mnt/judging")
    JUDGING_VOLUME_NAME: str = os.getenv("JUDGING_VOLUME_NAME", "judging_vol")

    JUDGING_TMPFS_SIZE: str = os.getenv("JUDGING_TMPFS_SIZE", "4G")

    # ------

    JUDGING_BASE_DIR_CONTAINER = "/judging"

    # --- validation data settings ---
    FEATURES_DATA_HOST_DIR: str = os.getenv(
        "FEATURES_DATA_HOST_DIR"
    )  # <-- value fed at runtime via compose.yml
    FEATURES_DATA_RUNNER_DIR: str = "/features"

    LABELS_DATA_HOST_DIR: str = os.getenv("LABELS_DATA_HOST_DIR")

    # ---------------------------------------------------
    # ---------------------------------------------------
    # ---------------------------------------------------

    CHUNK_SIZE: int = 1024 * 1024
    MAX_UPLOAD_SIZE: int = 50 * 1024 * 1024  # --> 50 mb

    # --- redis settings ---
    REDIS_HOST: str = os.getenv("REDIS_HOST", "redis")
    REDIS_PORT: int = int(os.getenv("REDIS_PORT", 6379))
    REDIS_PASSWORD = os.getenv("REDIS_PASSWORD")

    REDIS_URL: str = f"redis://:{REDIS_PASSWORD}@{REDIS_HOST}:{REDIS_PORT}/0"

    JOB_CONCURRENCY: int = int(
        os.getenv("JOB_CONCURRENCY", 5)
    )  # --> # jobs to run in parallel using celery

    # --- frontend/cors settings ---
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "*")

    # --- competition timing ---

    # in ISO format
    COMPETITION_START: str = os.getenv("COMPETITION_START", "")
    COMPETITION_END: str = os.getenv("COMPETITION_END", "")
    BLIND_DURATION_HOURS: float = float(os.getenv("BLIND_DURATION_HOURS", "1"))

    # --- validation data URLs ---

    FEATURES_URL: str = os.getenv("FEATURES_URL", "")
    LABELS_URL: str = os.getenv("LABELS_URL", "")

    TEAMS_URL: str = os.getenv("TEAMS_URL", "")


settings = Settings()
