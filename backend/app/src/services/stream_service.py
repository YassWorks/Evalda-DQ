from typing import Annotated
from fastapi import Request, WebSocket, Depends, WebSocketDisconnect
import redis.asyncio as aioredis
from app.utils.logger import get_logger
from app.src.auth.rules import authenticate_websocket
from app.src.db.client import SupabaseDbDepWs
from supabase import AsyncClient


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
    def __init__(self, redis: aioredis.Redis, db: AsyncClient):
        self.redis = redis
        self.db = db

    async def get_verdict_streaming(
        self,
        websocket: WebSocket,
        submission_id: str,
        last_id: str = "0-0",
    ):
        """
        Streams verdict updates from Redis Stream and forwards to WebSocket.
        Supports session recovery by resuming from a specific message ID.
        WebSocket should already be accepted before calling this method.
        """
        logger.info(f"WebSocket connection accepted for submission {submission_id}")

        # authenticate user and check team
        current_user = await authenticate_websocket(websocket, self.db)

        # step 1: authenticate user
        if not current_user:
            logger.error("Authentication failed, closing WebSocket")
            await websocket.close(code=1008, reason="Authentication Failed")
            return

        # step 2: check if user belongs to the team that owns the submission
        response = await (
            self.db.table("profiles")
            .select("team_id")
            .eq("id", current_user.id)
            .single()
            .execute()
        )
        team_id = response.data["team_id"]

        submission_response = await (
            self.db.table("submissions")
            .select("team_id")
            .eq("id", submission_id)
            .single()
            .execute()
        )
        submission_team_id = submission_response.data["team_id"]

        if team_id != submission_team_id:
            logger.warning(
                f"User {current_user.id} does not belong to the team that owns submission {submission_id}"
            )
            await websocket.close(code=1008, reason="Unauthorized Access")
            return

        # start stream
        logger.info(f"User {current_user.id} authenticated for stream {submission_id}")

        last_id = websocket.query_params.get("last_id", "0-0")

        logger.info(
            f"Starting verdict stream for submission {submission_id} from ID {last_id} from ID {last_id}"
        )

        stream_key = f"verdict_stream:{submission_id}"

        try:
            while True:
                # read from redis
                response = await self.redis.xread(
                    streams={stream_key: last_id}, count=5, block=5000
                )

                if not response:
                    await websocket.send_json({"type": "heartbeat"})
                    continue

                for _, messages in response:
                    for message_id, payload in messages:
                        logger.info(f"Sending update: {payload}")

                        # send to client
                        await websocket.send_json({"id": message_id, "data": payload})

                        # update cursor
                        last_id = message_id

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


def get_stream_service(redis: RedisStreamDep, db: SupabaseDbDepWs) -> StreamService:
    """Dependency Provider that injects the Redis client and Supabase client into the service."""
    return StreamService(redis, db)
