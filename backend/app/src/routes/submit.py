"""
POST /submit — receive a .zip file, store it in Supabase Storage,
record the submission in the DB, and dispatch a Celery judging task.
"""

from __future__ import annotations

import struct
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from redis.asyncio import Redis

from app.src.auth import TokenPayload, get_current_user
from app.src.config import Settings, get_settings
from app.src.models.submission import SubmissionResponse, StreamEvent
from app.src.supabase_client import get_supabase, upload_submission

router = APIRouter(tags=["submissions"])

# ZIP magic bytes (PK\x03\x04)
_ZIP_MAGIC = b"PK\x03\x04"


# ── Helpers ─────────────────────────────────────────────────


def _is_zip(header: bytes) -> bool:
    """Check the first 4 bytes for the ZIP local-file-header signature."""
    return len(header) >= 4 and header[:4] == _ZIP_MAGIC


async def _enforce_rate_limit(
    redis: Redis,
    team_id: str,
    window: int,
) -> None:
    """Raise 429 if the team already submitted within *window* seconds."""
    key = f"rate:submit:{team_id}"
    # Atomic check-and-set: returns True if key was set (i.e., didn't exist), False if existed
    was_set = await redis.set(key, 1, ex=window, nx=True)
    
    if not was_set:
        ttl = await redis.ttl(key)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limited. Try again in {ttl}s.",
        )


# ── Route ───────────────────────────────────────────────────


@router.post(
    "/submit",
    response_model=SubmissionResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Upload a submission zip",
)
async def submit(
    file: UploadFile,
    user: TokenPayload = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """
    Accept a **.zip** upload, persist it, and queue it for judging.

    The response includes a ``submission_id`` that the frontend uses
    to open an SSE connection at ``/stream/{submission_id}``.
    """
    # ── Guard: must be in a team ────────────────────────────
    if not user.team_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must join a team before submitting.",
        )

    # ── Guard: file type ────────────────────────────────────
    if file.content_type not in ("application/zip", "application/x-zip-compressed"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only .zip files are accepted.",
        )

    # ── Read & validate ─────────────────────────────────────
    contents = await file.read()

    if len(contents) > settings.max_zip_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the {settings.max_zip_size_mb} MB limit.",
        )

    if not _is_zip(contents):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Uploaded file is not a valid zip archive (bad magic bytes).",
        )

    # ── Rate limit ──────────────────────────────────────────
    from app.src.dependencies import get_redis  # avoid circular import

    redis: Redis = get_redis()
    await _enforce_rate_limit(redis, user.team_id, settings.rate_limit_seconds)

    # ── Persist ─────────────────────────────────────────────
    submission_id = str(uuid.uuid4())
    storage_path = f"{user.team_id}/{submission_id}.zip"

    # Upload to Supabase Storage
    await upload_submission(contents, storage_path)

    # Insert row in the submissions table
    supabase = get_supabase()
    supabase.table("submissions").insert(
        {
            "id": submission_id,
            "user_id": user.user_id,
            "team_id": user.team_id,
            "s3_key": storage_path,
            "status": "pending",
            "score": 0.0,
        }
    ).execute()

    # ── Seed Redis metadata for the SSE stream ──────────────
    meta_key = f"submission:{submission_id}:meta"
    await redis.hset(
        meta_key,
        mapping={
            "team_id": user.team_id,
            "user_id": user.user_id,
            "status": "pending",
        },
    )
    await redis.expire(meta_key, 3600)  # auto-cleanup after 1 hour

    # ── Publish initial event ───────────────────────────────
    import json

    initial_event = StreamEvent(
        step="upload",
        status="done",
        message="Submission received — queued for processing",
        progress=10,
    )
    channel = f"submission:{submission_id}:events"
    await redis.publish(channel, initial_event.model_dump_json())

    # ── Dispatch Celery task ────────────────────────────────
    from app.src.tasks.judge import judge_submission

    judge_submission.delay(submission_id, user.team_id, storage_path)

    return SubmissionResponse(
        id=submission_id,
        status="queued",
        created_at=datetime.now(timezone.utc),
    )
