from fastapi import WebSocketDisconnect, WebSocket
import redis.asyncio as aioredis
from app.utils.logger import get_logger
from app.src.db.client import SupabaseDbDepWs, RedisDepWs
from supabase import AsyncClient


logger = get_logger(__name__)


class StreamService:
    def __init__(self, redis: aioredis.Redis, db: AsyncClient):
        self.redis = redis
        self.db = db

    async def get_verdict_streaming(
        self,
        websocket: WebSocket,
        submission_id: str,
        user,
        last_id: str = "0-0",
    ):
        """
        Streams verdict updates.
        Assumes WebSocket is accepted and user is authenticated by the router.
        """

        try:
            response = await (
                self.db.table("profiles")
                .select("team_id")
                .eq("id", user.id)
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
                    f"User {user.id} unauthorized for submission {submission_id}"
                )
                await websocket.close(code=1008, reason="Unauthorized Access")
                return

        except Exception as e:
            logger.error(f"Error checking team permissions: {e}")
            await websocket.close(code=1011, reason="Internal Error")
            return

        # start stream
        logger.info(f"User {user.id} starting stream for {submission_id}")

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
                        # send to client
                        await websocket.send_json({"id": message_id, "data": payload})

                        # update cursor
                        last_id = message_id

                        if payload.get("status") in ["accepted", "rejected", "completed", "failed", "error"]:
                            logger.info(f"Stream {submission_id} finished.")
                            await websocket.close()
                            return

        except WebSocketDisconnect:
            logger.info(f"Client disconnected from stream {submission_id}")
        except Exception as e:
            logger.error(f"Error streaming verdict for {submission_id}: {str(e)}")
            try:
                await websocket.close()
            except:
                pass


def get_stream_service(redis: RedisDepWs, db: SupabaseDbDepWs) -> StreamService:
    """Factory function for StreamService dependency injection."""
    return StreamService(redis, db)
