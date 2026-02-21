from pydantic import BaseModel


class AdminAnalytics(BaseModel):
    total_users: int
    total_teams: int
    total_submissions: int
    accepted_submissions: int
    rejected_submissions: int
    jobs_in_queue: int


class SubmissionBucket(BaseModel):
    hour: str  # ISO-8601 truncated to hour
    total: int
    accepted: int
    rejected: int


class SubmissionsOverTimeResponse(BaseModel):
    buckets: list[SubmissionBucket]


class AdminTeamEntry(BaseModel):
    id: str
    name: str
    best_score: float
    submissions_count: int
    github_repo_link: str | None
    member_count: int
    created_at: str
