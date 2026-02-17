import logging
import sys
from pathlib import Path
from datetime import datetime
from app.src.settings.settings import settings
import os
import re


class RedactingFilter(logging.Filter):
    """Filter to redact sensitive tokens from log messages/args."""

    def filter(self, record):
        if isinstance(record.msg, str):
            record.msg = self._redact(record.msg)
        if record.args:
            new_args = list(record.args)
            for i, arg in enumerate(new_args):
                if isinstance(arg, str):
                    new_args[i] = self._redact(arg)
            record.args = tuple(new_args)
        return True

    def _redact(self, text: str) -> str:
        return re.sub(r"token=[^&\s]+", "token=********", text)


class Logger:
    """Simple centralized logger for all DQJudge components."""

    _loggers = {}
    _log_dir = None

    @classmethod
    def _get_log_dir(cls) -> Path:
        """Get or create the logs directory at project root."""
        if cls._log_dir is None:
            cls._log_dir = Path(settings.DEFAULT_PATHS["logs"])
            os.makedirs(cls._log_dir, exist_ok=True)
        return cls._log_dir

    @classmethod
    def _get_log_file(cls) -> Path:
        """Get today's log file path."""
        log_dir = cls._get_log_dir()
        today = datetime.now().strftime("%Y-%m-%d")
        os.makedirs(log_dir, exist_ok=True)
        return log_dir / f"{today}.log"

    @classmethod
    def get_logger(cls, name: str) -> logging.Logger:
        """
        Get or create a logger with the specified name.

        Args:
            name: Logger name (typically module name)

        Returns:
            Configured logger instance
        """
        if name in cls._loggers:
            return cls._loggers[name]

        logger = logging.getLogger(name)
        logger.setLevel(logging.DEBUG)
        logger.handlers.clear()

        logger.addFilter(RedactingFilter())

        formatter = logging.Formatter(
            fmt="%(asctime)s - [%(levelname)s] => %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )

        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setLevel(logging.INFO)
        console_handler.setFormatter(formatter)
        logger.addHandler(console_handler)

        # file handler (daily log file)
        if settings.ENV not in ("production", "prod"):
            try:
                log_file = cls._get_log_file()
                file_handler = logging.FileHandler(log_file, encoding="utf-8")
                file_handler.setLevel(logging.DEBUG)
                file_handler.setFormatter(formatter)
                logger.addHandler(file_handler)
            except Exception as e:
                logger.warning(f"Could not create file handler: {e}")

        logger.propagate = False

        cls._loggers[name] = logger
        return logger


def get_logger(name: str) -> logging.Logger:
    """
    Get a logger instance.

    Usage:
        logger = get_logger(__name__)
        logger.info("Processing...")

    Args:
        name: Logger name (use __name__ for automatic module naming)

    Returns:
        Configured logger instance
    """
    return Logger.get_logger(name)


def configure_uvicorn_logging():
    """Configure Uvicorn loggers to use our RedactingFilter to mask tokens in logs."""
    redacting_filter = RedactingFilter()

    for logger_name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        uvicorn_logger = logging.getLogger(logger_name)
        uvicorn_logger.addFilter(redacting_filter)


configure_uvicorn_logging()
