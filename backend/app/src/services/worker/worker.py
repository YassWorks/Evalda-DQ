from celery import Celery
from app.src.settings.settings import settings

celery_app = Celery("worker", broker=settings.REDIS_URL, backend=settings.REDIS_URL)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_acks_late=True,  # --> acknowledge tasks only after completion
    task_routes={
        "app.src.services.worker.tasks.process_submission": {
            "queue": "process_submission"
        }
    },  # --> route specific tasks to a dedicated queue
    worker_prefetch_multiplier=1,
)
