import json
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
import redis.asyncio as aioredis
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from slowapi.util import get_remote_address

from app.src.auth.limiter import limiter
from app.src.db.client import SupabaseDbDep
from app.src.settings.settings import settings
from app.utils.logger import get_logger

router = APIRouter(tags=["Leaderboard"])
logger = get_logger(__name__)

# ---------------------------------------------------------------------------
# Response models
# ---------------------------------------------------------------------------


class LeaderboardEntry(BaseModel):
    rank: int
    best_score: float
    team_name: Optional[str] = None  # only populated for the requester's own team


class LeaderboardResponse(BaseModel):
    competition_start: Optional[str] = None
    competition_end: Optional[str] = None
    blind_start: Optional[str] = None
    is_blind: bool
    leaderboard: list[LeaderboardEntry]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

REDIS_FROZEN_KEY = "leaderboard:frozen"


def _parse_iso(value: str) -> Optional[datetime]:
    """Parse an ISO-8601 string into a timezone-aware datetime, or None."""
    if not value:
        return None
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _compute_blind_start(
    competition_end: Optional[datetime],
) -> Optional[datetime]:
    if competition_end is None:
        return None
    return competition_end - timedelta(hours=settings.BLIND_DURATION_HOURS)


def _extract_team_id_from_request(request: Request) -> Optional[str]:
    """
    Best-effort extraction of the caller's team_id from the JWT.
    Returns None when there is no valid auth header (public visitor).
    """
    authorization = request.headers.get("Authorization")
    if not authorization:
        return None
    try:
        token = authorization.split(" ")[1]
        payload = jwt.decode(token, options={"verify_signature": False})
        # Supabase stores custom claims under app_metadata or user_metadata.
        # The team_id may also have been written into a custom claim.
        # We'll resolve it from the DB instead — return the user_id here.
        return payload.get("sub")  # user_id, resolved to team later
    except Exception:
        return None


async def _get_redis(request: Request) -> aioredis.Redis:
    pool = request.app.state.redis_pool
    return aioredis.Redis(connection_pool=pool)


async def _resolve_team_id(
    db, user_id: Optional[str]
) -> Optional[str]:
    """Look up the team_id for a user from the profiles table."""
    if user_id is None:
        return None
    try:
        response = await (
            db.table("profiles")
            .select("team_id")
            .eq("id", user_id)
            .single()
            .execute()
        )
        return response.data.get("team_id") if response.data else None
    except Exception:
        return None


async def _fetch_leaderboard_from_db(db) -> list[dict]:
    """
    Query the teams table ordered by best_score DESC and return a ranked list.
    Each item: {"team_id": ..., "team_name": ..., "best_score": ..., "rank": ...}
    """
    response = await (
        db.table("teams")
        .select("id, name, best_score")
        .order("best_score", desc=True)
        .execute()
    )

    ranked: list[dict] = []
    for idx, row in enumerate(response.data or [], start=1):
        ranked.append(
            {
                "team_id": row["id"],
                "team_name": row["name"],
                "best_score": row.get("best_score") or 0.0,
                "rank": idx,
            }
        )
    return ranked


def _build_response(
    ranked: list[dict],
    caller_team_id: Optional[str],
    is_blind: bool,
    comp_start: Optional[datetime],
    comp_end: Optional[datetime],
    blind_start: Optional[datetime],
) -> LeaderboardResponse:
    entries: list[LeaderboardEntry] = []
    for row in ranked:
        is_own_team = caller_team_id is not None and row["team_id"] == caller_team_id
        entries.append(
            LeaderboardEntry(
                rank=row["rank"],
                best_score=row["best_score"],
                team_name=row["team_name"] if is_own_team else None,
            )
        )
    return LeaderboardResponse(
        competition_start=comp_start.isoformat() if comp_start else None,
        competition_end=comp_end.isoformat() if comp_end else None,
        blind_start=blind_start.isoformat() if blind_start else None,
        is_blind=is_blind,
        leaderboard=entries,
    )


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------


@router.get("/leaderboard", response_model=LeaderboardResponse)
@limiter.limit("10/minute", key_func=get_remote_address)
async def get_leaderboard(
    request: Request,
    db: SupabaseDbDep,
):
    """
    Public leaderboard endpoint.

    * Authenticated callers see their own team name; everyone else is anonymous.
    * During the blind window (last N hours of the competition) scores are
      frozen at the pre-blind snapshot stored in Redis.
    """
    comp_start = _parse_iso(settings.COMPETITION_START)
    comp_end = _parse_iso(settings.COMPETITION_END)
    blind_start = _compute_blind_start(comp_end)

    now = datetime.now(timezone.utc)
    is_blind = blind_start is not None and now >= blind_start

    # --- resolve caller identity (best-effort, no 401 on failure) ---
    user_id = _extract_team_id_from_request(request)  # actually user_id
    caller_team_id = await _resolve_team_id(db, user_id)

    # --- fetch / cache leaderboard data ---
    redis_client = await _get_redis(request)
    try:
        if is_blind:
            # Try to read the frozen snapshot from Redis
            cached = await redis_client.get(REDIS_FROZEN_KEY)
            if cached is not None:
                ranked = json.loads(cached)
            else:
                # First request after blind mode started — snapshot current data
                ranked = await _fetch_leaderboard_from_db(db)
                # Cache with TTL that spans until well after competition ends
                ttl_seconds = int(
                    (comp_end - now).total_seconds() + 3600
                ) if comp_end else 86400
                await redis_client.set(
                    REDIS_FROZEN_KEY,
                    json.dumps(ranked),
                    ex=max(ttl_seconds, 60),
                )
        else:
            # Outside blind window — always serve fresh data.
            # Also clear any stale frozen cache (e.g. from a previous run).
            ranked = await _fetch_leaderboard_from_db(db)
            await redis_client.delete(REDIS_FROZEN_KEY)
    finally:
        await redis_client.close()

    return _build_response(
        ranked, caller_team_id, is_blind, comp_start, comp_end, blind_start
    )
