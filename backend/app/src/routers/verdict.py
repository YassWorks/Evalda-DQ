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
    # todo:
    # 0- verify that the submission belongs to the current user or their team -> if not, return 403 Forbidden
    # 1- subscribe to the Redis channel for this submission's verdict updates
    # 2- stream the updates to the client as they come in from the worker
    ...
