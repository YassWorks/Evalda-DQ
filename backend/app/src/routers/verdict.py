from fastapi import APIRouter, Depends, WebSocket
from app.src.auth.rules import authenticate_websocket
from app.src.services.stream_service import get_stream_service, StreamService
from app.src.db.client import get_supabase_client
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
    The actual logic is encapsulated in the StreamService.
    """
    # accept WebSocket connection
    await websocket.accept()
    logger.info(f"WebSocket connection accepted for submission {submission_id}")

    # authenticate
    db = get_supabase_client(websocket.app)
    current_user = await authenticate_websocket(websocket, db)

    if not current_user:
        logger.error("Authentication failed, closing WebSocket")
        await websocket.close(code=1008, reason="Authentication Failed")
        return

    logger.info(f"User {current_user.id} authenticated for stream {submission_id}")

    last_id = websocket.query_params.get("last_id", "0-0")
    logger.info(f"Starting stream from message ID: {last_id}")

    return await stream_service.get_verdict_streaming(
        websocket=websocket,
        submission_id=submission_id,
        current_user=current_user,
        last_id=last_id,
    )
