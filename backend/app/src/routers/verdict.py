from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from app.src.auth.rules import get_current_user
from app.src.services.stream_service import (
    stream_verdict_updates,
    verify_submission_access,
)
from app.utils.logger import get_logger

router = APIRouter(prefix="/verdict", tags=["Verdict"])

logger = get_logger(__name__)


## Server sent events endpoint for real-time verdict updates
@router.get("/stream/{submission_id}")
def stream_verdict(submission_id: str, current_user=Depends(get_current_user)):
    """Streams real-time verdict updates for a specific submission."""
    verify_submission_access(submission_id, current_user.id)
    return StreamingResponse(
        stream_verdict_updates(submission_id),
        media_type="text/event-stream",
    )
