from enum import Enum
from pydantic import BaseModel, field_validator
from app.src.settings.settings import settings


# (*) NOTE: this isn't synced with DB and front yet
class Role(str, Enum):
    USER = "user"
    ADMIN = "admin"


class Profile(BaseModel):
    id: str
    team_id: str | None
    email: str
    role: Role  # (*)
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
        if value > settings.MAX_SUBMISSIONS_PER_TEAM:
            raise ValueError(
                f"Submissions count cannot exceed {settings.MAX_SUBMISSIONS_PER_TEAM}"
            )
        return value
