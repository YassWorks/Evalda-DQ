from pydantic import BaseModel, field_validator
from app.src.settings.settings import MAX_SUBMISSIONS_PER_TEAM


class Profile(BaseModel):
    id: str
    team_id: str | None
    email: str
    created_at: str
    updated_at: str


class Team(BaseModel):
    id: str
    name: str
    members_count: int
    join_code: str
    submissions_count: int
    best_score: float
    github_repo_link: str | None
    created_at: str
    updated_at: str

    @field_validator("submissions_count")
    @classmethod
    def validate(cls, value: int) -> int:
        if value > MAX_SUBMISSIONS_PER_TEAM:
            raise ValueError(
                f"Submissions count cannot exceed {MAX_SUBMISSIONS_PER_TEAM}"
            )
        return value
