"""
Shared application-level dependencies (Redis, etc.).
"""

from __future__ import annotations

from functools import lru_cache

from redis.asyncio import Redis

from app.src.config import get_settings


_redis: Redis | None = None


async def init_redis() -> None:
    """Create the async Redis connection (call once at startup)."""
    global _redis
    settings = get_settings()
    _redis = Redis.from_url(
        settings.redis_url,
        decode_responses=True,
    )


async def close_redis() -> None:
    """Gracefully close the Redis connection (call at shutdown)."""
    global _redis
    if _redis:
        await _redis.close()
        _redis = None


def get_redis() -> Redis:
    """Return the async Redis instance (must call ``init_redis`` first)."""
    if _redis is None:
        raise RuntimeError("Redis has not been initialised — call init_redis() first")
    return _redis
