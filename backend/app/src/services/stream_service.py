from typing import Annotated
from fastapi import Request, WebSocket, Depends, WebSocketDisconnect
import asyncio
import redis.asyncio as aioredis
from app.utils.logger import get_logger


logger = get_logger(__name__)

# --- Annotations for Redis dependency injection ---


async def get_redis_client(request: Request):
    """
    Dependency for HTTP routes.
    Yields a client from the pool and closes it after the request.
    """
    pool = request.app.state.redis_pool
    client = aioredis.Redis(connection_pool=pool)
    try:
        yield client
    finally:
        await client.close()


async def get_redis_stream_client(websocket: WebSocket):
    """
    Dependency specifically for WebSockets.
    """
    pool = websocket.app.state.redis_pool
    client = aioredis.Redis(connection_pool=pool)
    try:
        yield client
    finally:
        await client.close()


RedisDep = Annotated[aioredis.Redis, Depends(get_redis_client)]
RedisStreamDep = Annotated[aioredis.Redis, Depends(get_redis_stream_client)]

# --------------------------------------------------


class StreamService:
    def __init__(self, redis: aioredis.Redis):
        self.redis = redis

    async def get_verdict_streaming(
        self, websocket: WebSocket, submission_id: str, current_user, last_id: str = "0-0"
    ):
        """
        Streams verdict updates from Redis Stream and forwards to WebSocket.
        Supports session recovery by resuming from a specific message ID.
        WebSocket should already be accepted before calling this method.
        """
        ################## DUMMY CODE ####################
        logger.info(f"Starting verdict stream for submission {submission_id} from ID {last_id}")

        stream_key = f"verdict_stream:{submission_id}"

        try:
            while True:
                # Read from Redis Stream (block for up to 5 seconds)
                response = await self.redis.xread(
                    streams={stream_key: last_id}, count=5, block=5000
                )

                if not response:
                    # No new messages - send heartbeat
                    await websocket.send_json({"type": "heartbeat"})
                    continue

                for _, messages in response:
                    for message_id, payload in messages:
                        logger.info(f"Sending update: {payload}")

                        # Send to client
                        await websocket.send_json({"id": message_id, "data": payload})

                        # Update cursor
                        last_id = message_id

                        # Check if we're done
                        if payload.get("status") in ["completed", "failed", "error"]:
                            logger.info(
                                f"Stream {submission_id} finished with status: {payload.get('status')}"
                            )
                            await websocket.close()
                            return

        except WebSocketDisconnect:
            logger.info(f"Client disconnected from stream {submission_id}")
        except Exception as e:
            logger.error(f"Error streaming verdict for {submission_id}: {str(e)}")
            try:
                await websocket.send_json({"error": str(e)})
                await websocket.close()
            except:
                pass


def get_stream_service(redis: RedisStreamDep) -> StreamService:
    """Dependency Provider that injects the Redis client into the service."""
    return StreamService(redis)
