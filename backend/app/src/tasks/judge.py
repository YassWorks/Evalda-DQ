"""
Celery task — ``judge_submission``

Orchestrates the full judging pipeline and publishes progress events
to Redis Pub/Sub so the SSE endpoint can stream them to the frontend.

Pipeline steps (stubs marked with TODO for the builder branch):
  1. download   — fetch zip from Supabase Storage
  2. validate   — verify required files exist (solution.py, requirements.txt)
  3. build      — build Docker image       (stub)
  4. run        — execute container         (stub)
  5. score      — compute metrics           (stub)
  6. report     — update leaderboard        (stub)
"""

from __future__ import annotations

import json
import time
import zipfile
from io import BytesIO

import redis as sync_redis

from app.src.celery_app import celery
from app.src.config import get_settings
from app.src.supabase_client import get_supabase


def _publish(r: sync_redis.Redis, sub_id: str, step: str, status: str, message: str, progress: int) -> None:
    """Publish a progress event to the submission's Redis channel."""
    channel = f"submission:{sub_id}:events"
    event = json.dumps(
        {
            "step": step,
            "status": status,
            "message": message,
            "progress": progress,
        }
    )
    r.publish(channel, event)


def _update_meta(r: sync_redis.Redis, sub_id: str, status: str) -> None:
    """Update the submission metadata hash in Redis."""
    r.hset(f"submission:{sub_id}:meta", "status", status)


def _update_db_status(sub_id: str, status: str, score: float = 0.0) -> None:
    """Update the submission row in Supabase."""
    supabase = get_supabase()
    update: dict = {"status": status}
    if score:
        update["score"] = score
    supabase.table("submissions").update(update).eq("id", sub_id).execute()


@celery.task(bind=True, name="judge_submission", max_retries=2)
def judge_submission(self, submission_id: str, team_id: str, storage_path: str) -> dict:
    """
    Main judging pipeline.  Each step publishes progress via Redis Pub/Sub.
    """
    settings = get_settings()
    r = sync_redis.from_url(settings.redis_url, decode_responses=True)

    try:
        # ── 1. Download ─────────────────────────────────────
        _publish(r, submission_id, "download", "running", "Downloading submission…", 15)
        _update_meta(r, submission_id, "processing")
        _update_db_status(submission_id, "processing")

        supabase = get_supabase()
        file_bytes = supabase.storage.from_(settings.supabase_bucket_name).download(
            storage_path
        )
        _publish(r, submission_id, "download", "done", "Submission downloaded", 25)

        # ── 2. Validate ─────────────────────────────────────
        _publish(r, submission_id, "validate", "running", "Validating archive…", 30)

        try:
            zf = zipfile.ZipFile(BytesIO(file_bytes))
        except zipfile.BadZipFile:
            _publish(r, submission_id, "validate", "error", "File is not a valid zip archive", 30)
            _update_db_status(submission_id, "rejected")
            _update_meta(r, submission_id, "rejected")
            return {"status": "rejected", "reason": "bad_zip"}

        names = zf.namelist()

        # Look for solution.py at any depth
        has_solution = any(n.endswith("solution.py") for n in names)
        has_requirements = any(n.endswith("requirements.txt") for n in names)

        if not has_solution:
            msg = "Missing solution.py in the archive"
            _publish(r, submission_id, "validate", "error", msg, 30)
            _update_db_status(submission_id, "rejected")
            _update_meta(r, submission_id, "rejected")
            return {"status": "rejected", "reason": "missing_solution"}

        if not has_requirements:
            msg = "Missing requirements.txt in the archive"
            _publish(r, submission_id, "validate", "error", msg, 30)
            _update_db_status(submission_id, "rejected")
            _update_meta(r, submission_id, "rejected")
            return {"status": "rejected", "reason": "missing_requirements"}

        _publish(r, submission_id, "validate", "done", "Archive validated — solution.py ✓  requirements.txt ✓", 40)

        # ── 3. Build Docker image ───────────────────────────
        _publish(r, submission_id, "build", "running", "Building Docker image…", 45)
        # TODO: Replace with actual Docker build logic from the builder branch
        time.sleep(1)  # simulate build time
        _publish(r, submission_id, "build", "done", "Docker image built successfully", 55)

        # ── 4. Run container ────────────────────────────────
        _publish(r, submission_id, "run", "running", "Running submission in sandbox…", 60)
        # TODO: Replace with actual container execution
        time.sleep(1)  # simulate run time
        _publish(r, submission_id, "run", "done", "Execution completed", 75)

        # ── 5. Score ────────────────────────────────────────
        _publish(r, submission_id, "score", "running", "Computing metrics…", 80)
        # TODO: Replace with actual scoring (latency, size, accuracy)
        time.sleep(0.5)  # simulate scoring
        mock_score = 0.0  # placeholder
        _publish(r, submission_id, "score", "done", f"Score: {mock_score}", 90)

        # ── 6. Report ──────────────────────────────────────
        _publish(r, submission_id, "report", "running", "Updating leaderboard…", 95)
        _update_db_status(submission_id, "accepted", score=mock_score)
        _update_meta(r, submission_id, "accepted")
        _publish(r, submission_id, "report", "done", "Submission accepted — leaderboard updated", 100)

        return {"status": "accepted", "score": mock_score}

    except Exception as exc:
        _publish(r, submission_id, "error", "error", f"Internal error: {exc}", 0)
        _update_db_status(submission_id, "rejected")
        _update_meta(r, submission_id, "rejected")
        raise self.retry(exc=exc)
    finally:
        r.close()
