"""
Celery application instance.

Start a worker with:
    celery -A app.src.celery_app worker --loglevel=info
"""

from celery import Celery

from app.src.config import get_settings

settings = get_settings()

celery = Celery(
    "dojudge",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.src.tasks.judge"],
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    # Limit max retries
    task_default_retry_delay=30,
    task_max_retries=3,
)
