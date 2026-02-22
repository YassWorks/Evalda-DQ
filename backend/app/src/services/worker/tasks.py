import errno
import shutil
from pathlib import Path

import redis

from app.src.services.worker.worker import celery_app
from app.src.settings.settings import settings
from app.src.db.client import get_sync_client
from app.src.services.judge_service import JudgeContainerError, JudgeService
from app.src.services.docker_service import DockerService
from app.src.services.scorer import score_submission
from app.utils.logger import get_logger

logger = get_logger(__name__)

redis_client = redis.Redis(
    host=settings.REDIS_HOST,
    port=settings.REDIS_PORT,
    password=settings.REDIS_PASSWORD,
    decode_responses=True,
)

# --- Helpers ---


def _stream_update(stream_key: str, status: str, message: str, progress: str, **extra):
    """Push an update to the Redis verdict stream."""
    payload = {"status": status, "message": message, "progress": progress, **extra}
    redis_client.xadd(stream_key, payload)


def _get_s3_key(db, job_id: str) -> str:
    """Fetch the storage path for this submission from the DB."""
    response = (
        db.table("submissions").select("s3_key").eq("id", job_id).single().execute()
    )
    s3_key = response.data.get("s3_key")
    if not s3_key:
        raise ValueError(f"No s3_key found for submission {job_id}")
    return s3_key


def _download_submission(db, s3_key: str, dest: Path):
    """Download the submission zip from Supabase storage to dest."""
    data = db.storage.from_(settings.SUBMISSIONS_BUCKET_NAME).download(s3_key)
    dest.write_bytes(data)


@celery_app.task(bind=True)
def process_submission(self, job_id: str):
    """Celery task: download, extract, build, and run a submission."""
    stream_key = f"verdict_stream:{job_id}"
    job_dir = Path(settings.JUDGING_PATH) / job_id

    try:
        # -- Setup: DB client, job directory, download zip
        db = get_sync_client()
        judge_service = JudgeService(DockerService())

        logger.info(f"[{job_id}] Creating job directory at {job_dir}")
        try:
            job_dir.mkdir(parents=True, exist_ok=True)
            job_dir.chmod(0o777)

        except OSError as e:
            if e.errno == errno.ENOSPC:
                logger.error(f"[{job_id}] tmpfs full, cannot create job directory")
                raise RuntimeError("Judging tmpfs is full. Retry later.") from e
            raise

        _stream_update(stream_key, "processing", "Downloading submission...", "5")

        s3_key = _get_s3_key(db, job_id)
        zip_path = job_dir / "submission.zip"
        try:
            _download_submission(db, s3_key, zip_path)
        except OSError as e:
            if e.errno == errno.ENOSPC:
                logger.error(f"[{job_id}] tmpfs full during submission download")
                raise RuntimeError("Judging tmpfs is full. Retry later.") from e
            raise
        logger.info(f"[{job_id}] Downloaded submission to {zip_path}")

        _stream_update(stream_key, "processing", "Validating submission...", "15")

        # ------------------------------------------------------------------
        # Phase A -- Extractor (secure unzip + requirements.txt check)

        logger.info(f"[{job_id}] Starting Extractor phase.")
        requirements_txt = judge_service.run_extractor(job_id)
        logger.info(f"[{job_id}] Extractor passed. Requirements:\n{requirements_txt}")

        _stream_update(
            stream_key, "processing", "Installing your dependencies...", "30"
        )

        # ------------------------------------------------------------------
        # Phase B -- Builder (install deps with uv)

        logger.info(f"[{job_id}] Starting Builder phase.")
        judge_service.run_builder(job_id)

        _stream_update(stream_key, "processing", "Running evaluation...", "55")

        # ------------------------------------------------------------------
        # Phase C -- Runner (execute user code with features only)

        logger.info(f"[{job_id}] Starting Runner phase.")
        judge_service.run_runner(job_id)

        # ------------------------------------------------------------------
        # Phase D -- Scorer (trusted, no user code)

        logger.info(f"[{job_id}] Scoring submission (trusted scorer).")
        verdict = score_submission(
            job_dir=str(job_dir),
            valid_csv_path="/mnt/labels_data/labels.csv",
        )

        # ------------------------------------------------------------------
        # Result: update DB and stream

        db.table("submissions").update(
            {
                "status": "accepted",
                "size": verdict.get("size"),
                "accuracy": verdict.get("accuracy"),
                "latency": verdict.get("latency"),
                "final_score": verdict.get("final_score"),
            }
        ).eq("id", job_id).execute()

        # update the submission count for the team
        logger.info(f"[{job_id}] Updating team submission count.")

        team_id = (
            db.table("submissions")
            .select("team_id")
            .eq("id", job_id)
            .single()
            .execute()
            .data.get("team_id")
        )

        if not team_id:
            logger.error(
                f"[{job_id}] No team_id found for submission when updating count."
            )
            return {
                "job_id": job_id,
                "status": "error",
                "message": "Team ID not found for submission.",
            }

        db.rpc("increment_submission_count", {"team_id": team_id}).execute()
        logger.info(f"[{job_id}] Team submission count updated.")

        db.rpc("update_best_score", {"p_team_id": team_id}).execute()
        logger.info(f"[{job_id}] Team best score updated.")

        _stream_update(
            stream_key,
            "accepted",
            "Evaluation complete.",
            "100",
            verdict="ACCEPTED",
            size=str(verdict.get("size", "")),
            accuracy=str(verdict.get("accuracy", "")),
            latency=str(verdict.get("latency", "")),
            final_score=str(verdict.get("final_score", "")),
        )

        logger.info(f"[{job_id}] Submission processed successfully.")
        return {"job_id": job_id, "status": "success", "verdict": verdict}

    except JudgeContainerError as exc:
        logger.error(f"[{job_id}] Pipeline failed at {exc.phase}: {exc.message}")

        try:
            db.table("submissions").update({"status": "rejected"}).eq(
                "id", job_id
            ).execute()
        except Exception:
            logger.error(
                f"[{job_id}] Failed to update DB status to 'rejected'.", exc_info=True
            )

        message = ""
        match exc.phase:
            case "Extractor":
                message = "Submission rejected during extraction. Check your zip file and requirements.txt. This is often caused by invalid requirements.txt syntax."
            case "Builder":
                message = "Submission rejected during building (installing your requirements). Check your requirements.txt. This often occurs if your dependencies are too large or have large binary wheels that exceed resource limits."
            case "Runner":
                message = "Submission rejected during execution (the container failed to run your code). Check your code for errors or infinite loops."
            case _:
                message = f"Submission processing failed."

        _stream_update(stream_key, "rejected", message, "0")
        raise exc

    except Exception as exc:
        logger.error(f"[{job_id}] Unexpected error: {exc}", exc_info=True)

        try:
            db = get_sync_client()
            db.table("submissions").update({"status": "rejected"}).eq(
                "id", job_id
            ).execute()
        except Exception:
            logger.error(
                f"[{job_id}] Failed to update DB status after unexpected error.",
                exc_info=True,
            )

        _stream_update(stream_key, "rejected", "Submission processing failed.", "0")
        raise exc

    finally:
        if job_dir.exists():
            try:
                shutil.rmtree(job_dir)
                logger.info(f"[{job_id}] Cleaned up job directory {job_dir}")
            except Exception as cleanup_exc:
                try:
                    if job_dir.exists():
                        logger.error(
                            f"[{job_id}] Failed to clean up job directory due to: {cleanup_exc}",
                            exc_info=True,
                        )
                    else:
                        logger.info(f"[{job_id}] Job directory already cleaned up.")
                except Exception as check_exc:
                    logger.error(
                        f"[{job_id}] Failed to check job directory existence after cleanup failure: {check_exc}",
                        exc_info=True,
                    )

        redis_client.expire(stream_key, 3600)
