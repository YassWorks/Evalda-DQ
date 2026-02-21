from fastapi import APIRouter, Depends, WebSocket, status
from app.src.services.stream_service import get_stream_service, StreamService
from app.src.auth.ws_guard import WebSocketGuard
from app.src.auth.rules import authenticate_websocket
from app.src.db.client import SupabaseDbDepWs, RedisDepWs
from app.utils.logger import get_logger
import redis.asyncio as aioredis

router = APIRouter(prefix="/verdict", tags=["Verdict"])
logger = get_logger(__name__)


async def get_ws_guard(redis: RedisDepWs):
    """Factory function for WebSocketGuard dependency injection."""
    return WebSocketGuard(redis)


@router.websocket("/stream/{submission_id}")
async def stream_verdict(
    websocket: WebSocket,
    submission_id: str,
    stream_service: StreamService = Depends(get_stream_service),
    ws_guard: WebSocketGuard = Depends(get_ws_guard),
    db: SupabaseDbDepWs = None,
):
    """
    Streams real-time verdict updates.
    Includes Rate Limiting and Concurrency Control.

    Flow: accept → authenticate → rate-limit → acquire slot → stream.
    The slot is only released in `finally` when it was actually acquired.
    """
    await websocket.accept()

    slot_acquired = False
    user_id = None

    try:
        # authenticate after accept so we can close cleanly on failure
        user = await authenticate_websocket(websocket, db)

        if not user:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        user_id = user.id

        # apply rate limiting
        if not await ws_guard.check_rate_limit(user_id):
            logger.warning(f"WS Rate limit exceeded for user {user_id}")
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        if not await ws_guard.acquire_connection_slot(user_id):
            logger.warning(f"WS Concurrency limit exceeded for user {user_id}")
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        slot_acquired = True

        await stream_service.get_verdict_streaming(
            websocket=websocket,
            submission_id=submission_id,
            user=user,
            last_id=websocket.query_params.get("last_id", "0-0"),
        )
    except Exception as e:
        logger.error(f"WebSocket Router Error: {e}")
    finally:
        if slot_acquired and user_id:
            await ws_guard.release_connection_slot(user_id)
            logger.debug(f"WS Connection slot released for {user_id}")
