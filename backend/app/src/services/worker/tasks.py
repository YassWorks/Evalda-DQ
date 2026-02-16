import time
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
    """Celery task to process a submission with mock updates."""
    ################## DUMMY CODE ####################
    stream_key = f"verdict_stream:{job_id}"

    try:
        # Step 1: Started
        logger.info(f"Starting processing for job {job_id}")
        redis_client.xadd(
            stream_key,
            {"status": "started", "message": "Job started processing", "progress": "0"},
        )
        time.sleep(2)

        # Step 2: Downloading test cases
        logger.info(f"Downloading test cases for job {job_id}")
        redis_client.xadd(
            stream_key,
            {
                "status": "processing",
                "message": "Downloading test cases",
                "progress": "25",
            },
        )
        time.sleep(2)

        # Step 3: Running tests
        logger.info(f"Running tests for job {job_id}")
        redis_client.xadd(
            stream_key,
            {
                "status": "processing",
                "message": "Running test case 1/3",
                "progress": "50",
            },
        )
        time.sleep(2)

        redis_client.xadd(
            stream_key,
            {
                "status": "processing",
                "message": "Running test case 2/3",
                "progress": "65",
            },
        )
        time.sleep(2)

        redis_client.xadd(
            stream_key,
            {
                "status": "processing",
                "message": "Running test case 3/3",
                "progress": "80",
            },
        )
        time.sleep(2)

        # Step 4: Completed
        logger.info(f"Completed processing for job {job_id}")
        redis_client.xadd(
            stream_key,
            {
                "status": "completed",
                "message": "All tests passed!",
                "progress": "100",
                "verdict": "ACCEPTED",
            },
        )

        return {"job_id": job_id, "status": "success"}

    except Exception as e:
        logger.error(f"Error processing submission {job_id}: {e}")
        redis_client.xadd(
            stream_key,
            {"status": "failed", "message": f"Error: {str(e)}", "progress": "0"},
        )
        raise e
    finally:
        # Keep stream for 1 hour
        redis_client.expire(stream_key, 3600)
