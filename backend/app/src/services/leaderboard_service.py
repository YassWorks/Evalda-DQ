import json
from datetime import datetime, timedelta, timezone
from typing import Optional

import redis.asyncio as aioredis
from fastapi import Depends
from supabase import AsyncClient

from app.src.db.client import SupabaseDbDep, RedisDep
from app.src.models.leaderboard import LeaderboardEntry, LeaderboardResponse
from app.src.settings.settings import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

REDIS_FROZEN_KEY = "leaderboard:frozen"


def _parse_iso(value: str) -> Optional[datetime]:
    """Parse an ISO-8601 string into a timezone-aware datetime, or None."""
    if not value:
        return None
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


class LeaderboardService:
    """Encapsulates all leaderboard business logic."""

    def __init__(self, db: AsyncClient, redis: aioredis.Redis):
        self.db = db
        self.redis = redis

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def get_leaderboard(
        self, caller_user_id: Optional[str] = None
    ) -> LeaderboardResponse:
        """
        Build the full leaderboard response.

        * `caller_user_id` — if set, that user's team name is revealed.
        * During the blind window scores are frozen via a Redis snapshot.
        """
        comp_start = _parse_iso(settings.COMPETITION_START)
        comp_end = _parse_iso(settings.COMPETITION_END)
        blind_start = self._compute_blind_start(comp_end)

        now = datetime.now(timezone.utc)
        is_blind = blind_start is not None and now >= blind_start

        caller_team_id = await self._resolve_team_id(caller_user_id)
        ranked = await self._get_ranked_teams(is_blind, comp_end, now)

        return self._build_response(
            ranked, caller_team_id, is_blind, comp_start, comp_end, blind_start
        )

    # ------------------------------------------------------------------
    # Internals — competition timing
    # ------------------------------------------------------------------

    @staticmethod
    def _compute_blind_start(
        competition_end: Optional[datetime],
    ) -> Optional[datetime]:
        if competition_end is None:
            return None
        return competition_end - timedelta(hours=settings.BLIND_DURATION_HOURS)

    # ------------------------------------------------------------------
    # Internals — data access
    # ------------------------------------------------------------------

    async def _resolve_team_id(self, user_id: Optional[str]) -> Optional[str]:
        """Look up the team_id for a user from the profiles table."""
        if user_id is None:
            return None
        try:
            response = await (
                self.db.table("profiles")
                .select("team_id")
                .eq("id", user_id)
                .single()
                .execute()
            )
            return response.data.get("team_id") if response.data else None
        except Exception:
            return None

    async def _fetch_from_db(self) -> list[dict]:
        """
        Query the teams table ordered by best_score DESC and return a ranked list.
        Each item: {"team_id", "team_name", "best_score", "rank"}.
        """
        response = await (
            self.db.table("teams")
            .select("id, name, best_score")
            .order("best_score", desc=True)
            .execute()
        )
        return [
            {
                "team_id": row["id"],
                "team_name": row["name"],
                "best_score": row.get("best_score") or 0.0,
                "rank": idx,
            }
            for idx, row in enumerate(response.data or [], start=1)
        ]

    # ------------------------------------------------------------------
    # Internals — blind-mode caching
    # ------------------------------------------------------------------

    async def _get_ranked_teams(
        self,
        is_blind: bool,
        comp_end: Optional[datetime],
        now: datetime,
    ) -> list[dict]:
        """Return ranked teams, respecting the blind-mode freeze."""
        if is_blind:
            cached = await self.redis.get(REDIS_FROZEN_KEY)
            if cached is not None:
                return json.loads(cached)

            # First request after blind mode started — snapshot current data
            ranked = await self._fetch_from_db()
            ttl = (
                int((comp_end - now).total_seconds() + 3600)
                if comp_end
                else 86400
            )
            await self.redis.set(
                REDIS_FROZEN_KEY, json.dumps(ranked), ex=max(ttl, 60)
            )
            return ranked

        # Outside blind window — serve fresh, clear any stale cache
        ranked = await self._fetch_from_db()
        await self.redis.delete(REDIS_FROZEN_KEY)
        return ranked

    # ------------------------------------------------------------------
    # Internals — response building
    # ------------------------------------------------------------------

    @staticmethod
    def _build_response(
        ranked: list[dict],
        caller_team_id: Optional[str],
        is_blind: bool,
        comp_start: Optional[datetime],
        comp_end: Optional[datetime],
        blind_start: Optional[datetime],
    ) -> LeaderboardResponse:
        entries = [
            LeaderboardEntry(
                rank=row["rank"],
                best_score=row["best_score"],
                team_name=(
                    row["team_name"]
                    if caller_team_id is not None
                    and row["team_id"] == caller_team_id
                    else None
                ),
            )
            for row in ranked
        ]
        return LeaderboardResponse(
            competition_start=comp_start.isoformat() if comp_start else None,
            competition_end=comp_end.isoformat() if comp_end else None,
            blind_start=blind_start.isoformat() if blind_start else None,
            is_blind=is_blind,
            leaderboard=entries,
        )


# ---------------------------------------------------------------------------
# FastAPI dependency
# ---------------------------------------------------------------------------


def get_leaderboard_service(
    db: SupabaseDbDep, redis: RedisDep
) -> LeaderboardService:
    return LeaderboardService(db, redis)
