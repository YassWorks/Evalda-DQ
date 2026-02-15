import redis
from app.src.services.worker.worker import celery_app
from app.src.settings.settings import settings
from app.utils.logger import get_logger


logger = get_logger(__name__)


redis_client = redis.Redis(
    host=settings.REDIS_HOST,
    port=settings.REDIS_PORT,
    password=settings.REDIS_PASSWORD,
    decode_responses=True,
)


@celery_app.task(bind=True)
def process_submission(self, job_id: str):
    """Celery task to process a submission."""
    # stream_key = f"job_stream:{job_id}"

    # try:
    #     message = {}
    #     redis_client.xadd(stream_key, message)

    #     return {"job_id": job_id, "status": "success"}

    # except Exception as e:
    #     logger.error(f"Error processing submission {job_id}: {e}")
    #     redis_client.xadd(stream_key, {"status": "failed"})
    #     raise e
    # finally:
    #     redis_client.expire(stream_key, 3600)
