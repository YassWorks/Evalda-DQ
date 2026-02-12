import os
from pathlib import Path


class Settings:
    """Centralized settings for DQJudge application."""

    MAX_SUBMISSIONS_PER_TEAM = 20
    PREFIX = "~/app/.cache/dqjudge"

    DEFAULT_PATHS = {"logs": str(Path(f"{PREFIX}/logs").expanduser())}

    ENV = os.getenv("ENV")
    SUBMISSIONS_BUCKET = os.getenv("SUBMISSIONS_BUCKET", "submissions")

    VERDICT_STREAM_POLL_SECONDS = float(os.getenv("VERDICT_STREAM_POLL_SECONDS", "2.0"))
    VERDICT_STREAM_MAX_POLLS = int(os.getenv("VERDICT_STREAM_MAX_POLLS", "5"))


settings = Settings()
