from fastapi import APIRouter, Depends, HTTPException
from app.src.auth.rules import get_current_user
from app.src.db.client import db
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


@router.post("/submit")
def submit_solution(current_user=Depends(get_current_user)):
    raise HTTPException(
        status_code=501, detail="Submission endpoint not implemented yet"
    )
