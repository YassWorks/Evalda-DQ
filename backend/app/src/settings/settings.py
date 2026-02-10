import os
from pathlib import Path


class Settings:
    """Centralized settings for DQJudge application."""
    
    MAX_SUBMISSIONS_PER_TEAM = 20
    PREFIX = "~/app/.cache/dqjudge"

    DEFAULT_PATHS = {"logs": str(Path(f"{PREFIX}/logs").expanduser())}

    ENV = os.getenv("ENV")


settings = Settings()
