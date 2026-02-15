from fastapi import APIRouter, Depends, WebSocket
from app.src.auth.rules import get_current_user
from app.src.services.stream_service import get_stream_service, StreamService
from app.utils.logger import get_logger

router = APIRouter(prefix="/verdict", tags=["Verdict"])
logger = get_logger(__name__)


@router.websocket("/stream/{submission_id}")
async def stream_verdict(
    websocket: WebSocket,
    submission_id: str,
    current_user=Depends(get_current_user),
    stream_service: StreamService = Depends(get_stream_service),
):
    """
    Streams real-time verdict updates for a specific submission.
    The actual logic is encapsulated in the StreamService.
    """
    logger.info(f"User {current_user} requesting stream for {submission_id}")

    return await stream_service.get_verdict_streaming(
        websocket=websocket, submission_id=submission_id, current_user=current_user
    )
