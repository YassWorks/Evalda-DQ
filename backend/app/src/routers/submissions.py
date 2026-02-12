from fastapi import APIRouter, Depends, File, UploadFile
from app.src.auth.rules import get_current_team_for_user, get_current_user
from app.src.db.client import db
from app.src.services.submissions_service import submit_solution_flow
from app.utils.logger import get_logger

router = APIRouter(prefix="/submissions", tags=["Submissions"])

logger = get_logger(__name__)


@router.get("/")
def get_my_submissions(current_user=Depends(get_current_user)):
    """Fetches all submissions for the currently authenticated user."""
    logger.info(f"User requesting data: {current_user.id}")

    response = (
        db.table("submissions").select("*").eq("user_id", current_user.id).execute()
    )

    return response.data


@router.get("/team")
def get_team_sub(current_team=Depends(get_current_team_for_user)):
    """Fetches all submissions for the team of the currently authenticated user."""
    return {"message": f"Fetching submissions for team {current_team}"}


@router.post("/submit")
def submit_solution(
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    current_team=Depends(get_current_team_for_user),
):
    """Endpoint for users to submit their solutions for evaluation."""
    submission_id = submit_solution_flow(current_user.id, current_team, file)
    return {"submission_id": submission_id}
