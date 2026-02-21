import redis.asyncio as aioredis
from app.utils.logger import get_logger

logger = get_logger(__name__)


class WebSocketGuard:
    def __init__(self, redis: aioredis.Redis):
        self.redis = redis
        self.MAX_CONNECTIONS = 1  # <-- max active tabs per user
        self.RATE_LIMIT = 10  # <-- max new connections per minute
        self.RATE_WINDOW = 60

    async def check_rate_limit(self, user_id: str) -> bool:
        """
        Prevents rapid reconnection loops.
        Returns True if allowed, False if blocked.
        """
        key = f"ws_ratelimit:{user_id}"

        current_count = await self.redis.incr(key)

        if current_count == 1:
            await self.redis.expire(key, self.RATE_WINDOW)

        return current_count <= self.RATE_LIMIT

    async def acquire_connection_slot(self, user_id: str) -> bool:
        """
        Increments active connection count.
        Returns True if slot acquired, False if limit reached.
        """
        key = f"ws_active:{user_id}"

        active_count = await self.redis.incr(key)  # atomic

        # safety expiry
        if active_count == 1:
            await self.redis.expire(key, 7200)

        if active_count > self.MAX_CONNECTIONS:
            await self.redis.decr(key)
            return False

        return True

    async def release_connection_slot(self, user_id: str):
        """
        Decrements active connection count on disconnect.
        Floors at 0 to prevent counter drift from locking users out.
        """
        key = f"ws_active:{user_id}"
        val = await self.redis.decr(key)
        if val < 0:
            await self.redis.set(key, 0)
