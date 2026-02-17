from app.src.services.worker.worker import celery_app
from app.src.services.worker import tasks  # noqa: F401

__all__ = ["celery_app", "tasks"]
