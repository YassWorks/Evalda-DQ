from fastapi import APIRouter, Depends, WebSocket
from app.src.services.stream_service import get_stream_service, StreamService
from app.utils.logger import get_logger

router = APIRouter(prefix="/verdict", tags=["Verdict"])
logger = get_logger(__name__)


@router.websocket("/stream/{submission_id}")
async def stream_verdict(
    websocket: WebSocket,
    submission_id: str,
    stream_service: StreamService = Depends(get_stream_service),
):
    """
    Streams real-time verdict updates for a specific submission.
    Supports session recovery via the 'last_id' query parameter.
    """
    await websocket.accept()

    return await stream_service.get_verdict_streaming(
        websocket=websocket,
        submission_id=submission_id,
        last_id=websocket.query_params.get("last_id", "0-0"),
    )
