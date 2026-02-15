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
        self, websocket: WebSocket, submission_id: str, current_user
    ):
        """
        Streams real-time updates from Redis Streams to the WebSocket client.
        Includes reliability via 'last_id' handshake and clean disconnection handling.
        """
        await websocket.accept()

        stream_key = f"verdict_stream:{submission_id}"
        last_id = "0-0"  # <-- start from the beginning

        # 1. Handshake Phase: Reliability
        # Allows the frontend to resume after a disconnect by sending the last ID received
        try:
            # Wait 2 seconds for an optional handshake message
            init_payload = await asyncio.wait_for(websocket.receive_json(), timeout=2.0)
            if isinstance(init_payload, dict) and "last_id" in init_payload:
                last_id = init_payload["last_id"]
                logger.info(f"Resuming stream for {submission_id} from {last_id}")
        except (asyncio.TimeoutError, Exception):
            logger.debug(f"No handshake for {submission_id}, starting from 0-0")

        # 2. Complex Pre-flight Checks
        # Add logic here: e.g., check if user has permission to view this specific submission
        await self._run_security_checks(submission_id, current_user)

        try:
            while True:
                # 3. Read from Redis Stream
                # block=5000: Wait up to 5s for new data before yielding (prevents busy-loop)
                # count=1: Process messages one by one (or increase for high throughput)
                response = await self.redis.xread(
                    streams={stream_key: last_id}, count=5, block=5000
                )

                if not response:
                    # No new messages within the block time.
                    # Use this space for heartbeats if your proxy (Nginx/Cloudflare) drops idle connections.
                    # await websocket.send_json({"type": "ping"})
                    continue

                for _, messages in response:
                    for message_id, payload in messages:

                        # --- TEMPLATE: Complex Operations Hook ---
                        # Here you can transform the data, perform DB lookups,
                        # or filter info based on user roles before sending.
                        processed_data = await self._process_message_logic(payload)
                        # -----------------------------------------

                        # 4. Send to Frontend
                        await websocket.send_json(
                            {"id": message_id, "data": processed_data}
                        )

                        # Update the cursor
                        last_id = message_id

                        # 5. Termination Logic
                        # If the Celery task marked the stream as finished
                        if payload.get("status") in ["completed", "failed", "error"]:
                            logger.info(
                                f"Stream {submission_id} reached terminal state: {payload.get('status')}"
                            )
                            await websocket.close()
                            return

        except WebSocketDisconnect:
            logger.info(f"Client disconnected from stream {submission_id}")
        except Exception as e:
            logger.error(f"Error streaming verdict for {submission_id}: {str(e)}")
            try:
                await websocket.send_json({"error": "Internal streaming error"})
                await websocket.close()
            except:
                pass

    async def _run_security_checks(self, submission_id: str, user):
        """Hook for complex permission logic."""
        # Example: if user.id != submission.owner_id: raise HTTPException(...)
        pass

    async def _process_message_logic(self, payload: dict) -> dict:
        """Hook for data transformation before it reaches the frontend."""
        # Example: Remove sensitive internal metadata
        # payload.pop("internal_worker_logs", None)
        return payload


def get_stream_service(redis: RedisStreamDep) -> StreamService:
    """Dependency Provider that injects the Redis client into the service."""
    return StreamService(redis)
