from fastapi import APIRouter, Depends, HTTPException
from app.src.auth.rules import get_current_team_for_user, get_current_user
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


@router.get("/team")
def get_team_sub(current_team=Depends(get_current_team_for_user)):
    """Fetches all submissions for the team of the currently authenticated user."""
    return {"message": f"Fetching submissions for team {current_team}"}


@router.post("/submit")
def submit_solution(current_user=Depends(get_current_user)):
    """Endpoint for users to submit their solutions for evaluation."""
    ...
    # todo:
    # 0- create a new submission record in the database with status "pending"
    # 1- get the .zip file from the request
    # 2- simple check if it's a .zip file (refuse early if not -> update status to "rejected")
    # 3- store the file in the submissions bucket in Supabase Storage
    # 4- update the submission record with the S3 key and set status to "processing"
    # 5- push the submission id to the redis queue for processing by the worker (celery)
    # 6- return the submission id to the user for tracking
