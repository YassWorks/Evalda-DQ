"""
GET /stream/{sub_id} — Server-Sent Events (SSE) endpoint.

The frontend opens this after a successful POST /submit to receive
real-time progress updates from the Celery judging pipeline.
"""

from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from redis.asyncio import Redis

from app.src.auth import TokenPayload, get_current_user

router = APIRouter(tags=["streaming"])


async def _sse_generator(redis: Redis, channel: str, timeout: int = 300):
    """
    Async generator that yields SSE-formatted messages from a Redis Pub/Sub
    channel.  Terminates on ``complete`` or ``error`` events, or after
    *timeout* seconds of inactivity.
    """
    pubsub = redis.pubsub()
    await pubsub.subscribe(channel)

    try:
        deadline = asyncio.get_event_loop().time() + timeout
        while asyncio.get_event_loop().time() < deadline:
            message = await pubsub.get_message(
                ignore_subscribe_messages=True, timeout=1.0
            )
            if message and message["type"] == "message":
                data = message["data"]
                if isinstance(data, bytes):
                    data = data.decode("utf-8")

                # Determine the SSE event type from payload
                try:
                    payload = json.loads(data)
                    evt_status = payload.get("status", "")
                    if evt_status == "error":
                        event_type = "error"
                    elif payload.get("progress", 0) >= 100:
                        event_type = "complete"
                    else:
                        event_type = "progress"
                except json.JSONDecodeError:
                    event_type = "progress"

                yield f"event: {event_type}\ndata: {data}\n\n"

                # Close the stream on terminal events
                if event_type in ("complete", "error"):
                    break

                # Reset deadline on activity
                deadline = asyncio.get_event_loop().time() + timeout
            else:
                # Send a keepalive comment every idle cycle
                yield ": keepalive\n\n"
                await asyncio.sleep(0.5)
    finally:
        await pubsub.unsubscribe(channel)
        await pubsub.close()


@router.get(
    "/stream/{sub_id}",
    summary="Stream judging progress via SSE",
)
async def stream(
    sub_id: str,
    user: TokenPayload = Depends(get_current_user),
):
    """
    Open a **Server-Sent Events** connection that streams progress
    updates for the given submission.

    Only the team that owns the submission may subscribe.
    """
    from app.src.dependencies import get_redis

    redis: Redis = get_redis()

    # ── Verify ownership ────────────────────────────────────
    meta_key = f"submission:{sub_id}:meta"
    meta = await redis.hgetall(meta_key)

    if not meta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submission not found or expired.",
        )

    # Decode bytes → str if needed (redis-py returns bytes by default)
    owner_team = meta.get("team_id") or meta.get(b"team_id", b"").decode()
    if owner_team != user.team_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this submission.",
        )

    # ── Stream SSE ──────────────────────────────────────────
    channel = f"submission:{sub_id}:events"
    return StreamingResponse(
        _sse_generator(redis, channel),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # disable nginx buffering
        },
    )
