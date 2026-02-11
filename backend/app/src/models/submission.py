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
    s3_key: str
    status: SubmissionStatus = SubmissionStatus.PENDING
    score: float
    created_at: str
