from fastapi import APIRouter, Depends, HTTPException
from app.src.auth.rules import get_current_user
from app.src.db.client import db
from app.utils.logger import get_logger

router = APIRouter(prefix="/verdict", tags=["Verdict"])

logger = get_logger(__name__)


## Server sent events endpoint for real-time verdict updates
@router.get("/stream/{submission_id}")
def stream_verdict(submission_id: str, current_user=Depends(get_current_user)):
    """Streams real-time verdict updates for a specific submission."""
    logger.info(
        f"User {current_user.id} requested verdict stream for submission {submission_id}"
    )

    raise HTTPException(
        status_code=501, detail="Verdict streaming endpoint not implemented yet"
    )
