from fastapi import APIRouter, Depends, UploadFile, File, Request, Query
from app.src.auth.rules import get_current_user
from app.utils.logger import get_logger
from app.src.services.submissions_service import (
    SubmissionsService,
    get_submission_service,
)
from app.src.auth.limiter import limiter

router = APIRouter(prefix="/submissions", tags=["Submissions"])

logger = get_logger(__name__)


@router.get("")
@limiter.limit("10/minute")
async def get_my_submissions(
    request: Request,
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Fetches all submissions for the currently authenticated user."""
    return await submissions_service.get_my_submissions(current_user)


@router.get("/team")
@limiter.limit("10/minute")
async def get_team_sub(
    request: Request,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Fetches paginated submissions for the team of the currently authenticated user."""
    return await submissions_service.get_team_submissions(current_user, page=page, page_size=page_size)


@router.get("/remaining")
@limiter.limit("20/minute")
async def get_submissions_remaining(
    request: Request,
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Returns how many submission attempts the current user's team has left."""
    return await submissions_service.get_submissions_remaining(current_user)


@router.post("")
@limiter.limit("1/minute")
async def submit_solution(
    request: Request,
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    submissions_service: SubmissionsService = Depends(get_submission_service),
):
    """Endpoint for users to submit their solutions for evaluation."""
    return await submissions_service.handle_submission(current_user, file)
