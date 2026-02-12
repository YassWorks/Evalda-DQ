import json
import time
from fastapi import HTTPException
from app.src.db.client import db
from app.src.settings.settings import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)


def verify_submission_access(submission_id: str, user_id: str) -> None:
    response = (
        db.table("submissions")
        .select("id")
        .eq("id", submission_id)
        .eq("user_id", user_id)
        .execute()
    )

    if not response.data:
        raise HTTPException(status_code=403, detail="Forbidden")


def stream_verdict_updates(submission_id: str):
    for _ in range(settings.VERDICT_STREAM_MAX_POLLS):
        response = (
            db.table("submissions")
            .select("status, latency, accuracy, final_score")
            .eq("id", submission_id)
            .single()
            .execute()
        )

        payload = response.data or {"status": "unknown"}
        yield f"data: {json.dumps(payload)}\n\n"

        time.sleep(settings.VERDICT_STREAM_POLL_SECONDS)
