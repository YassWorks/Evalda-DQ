from enum import Enum
from pydantic import BaseModel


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
