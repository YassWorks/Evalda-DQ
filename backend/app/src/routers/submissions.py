from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from app.src.auth.rules import get_current_user
from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.stream_service import RedisDep
from app.src.services.submissions_service import (
    SubmissionsService,
    get_submission_service,
)

router = APIRouter(prefix="/submissions", tags=["Submissions"])

logger = get_logger(__name__)


async def _enforce_rate_limit(redis, team_id: str, window: int):
    """Raise 429 if the team already submitted within *window* seconds."""
    key = f"rate:submit:{team_id}"
    was_set = await redis.set(key, 1, ex=window, nx=True)
    if not was_set:
        ttl = await redis.ttl(key)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limited. Try again in {ttl}s.",
        )


@router.get("")
async def get_my_submissions(
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Fetches all submissions for the currently authenticated user."""
    return await submissions_service.get_my_submissions(current_user)


@router.get("/team")
async def get_team_sub(
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Fetches all submissions for the team of the currently authenticated user."""
    return await submissions_service.get_team_submissions(current_user)


@router.get("/remaining")
async def get_submissions_remaining(
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Returns how many submission attempts the current user's team has left."""
    return await submissions_service.get_submissions_remaining(current_user)


@router.post("")
async def submit_solution(
    redis: RedisDep,
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Endpoint for users to submit their solutions for evaluation."""
    # Enforce per-team rate limit before any processing
    team_id = await submissions_service._get_team_id(current_user)
    if team_id:
        await _enforce_rate_limit(redis, str(team_id), settings.RATE_LIMIT_SECONDS)

    return await submissions_service.handle_submission(current_user, file)
