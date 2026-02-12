from fastapi import APIRouter, Depends, UploadFile, File
from app.src.auth.rules import get_current_team_for_user, get_current_user
from app.src.db.client import db
from app.utils.logger import get_logger
from app.src.services.submissions_service import (
    SubmissionsService,
    get_submission_service,
)

router = APIRouter(prefix="/submissions", tags=["Submissions"])

logger = get_logger(__name__)


@router.get("/")
async def get_my_submissions(current_user=Depends(get_current_user)):
    """Fetches all submissions for the currently authenticated user."""
    logger.info(f"User requesting data: {current_user.id}")

    response = (
        db.table("submissions").select("*").eq("user_id", current_user.id).execute()
    )

    return response.data


@router.get("/team")
async def get_team_sub(current_team=Depends(get_current_team_for_user)):
    """Fetches all submissions for the team of the currently authenticated user."""
    ...


@router.post("/submit")
async def submit_solution(
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Endpoint for users to submit their solutions for evaluation."""
    return await submissions_service.handle_submission(current_user, file)
