from fastapi import APIRouter, Depends, UploadFile, File
from app.src.auth.rules import get_current_user
from app.utils.logger import get_logger
from app.src.services.submissions_service import (
    SubmissionsService,
    get_submission_service,
)

router = APIRouter(prefix="/submissions", tags=["Submissions"])

logger = get_logger(__name__)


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
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Endpoint for users to submit their solutions for evaluation."""
    return await submissions_service.handle_submission(current_user, file)
