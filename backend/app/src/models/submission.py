"""
Pydantic response / event models for the submission pipeline.

Re-exports the existing ``Submission`` and ``SubmissionStatus`` from
the feat/auth branch and adds the API-specific models.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel


# ── Re-export existing models ──────────────────────────────


class SubmissionStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class Submission(BaseModel):
    id: str
    user_id: str
    team_id: str | None
    s3_key: str | None
    status: SubmissionStatus = SubmissionStatus.PENDING
    size: float
    latency: float
    accuracy: float
    final_score: float
    created_at: str


# ── API response models ────────────────────────────────────


class SubmissionResponse(BaseModel):
    """Returned by ``POST /submit``."""

    id: str
    status: str
    created_at: datetime


class StreamEvent(BaseModel):
    """Published to the Redis Pub/Sub channel and streamed via SSE."""

    step: str
    status: Literal["pending", "running", "done", "error"]
    message: str
    progress: int  # 0-100
