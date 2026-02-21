from collections import defaultdict
from datetime import datetime, timezone

import redis.asyncio as aioredis
from supabase import AsyncClient

from app.src.db.client import SupabaseDbDep, RedisDep
from app.src.models.admin import (
    AdminAnalytics,
    AdminTeamEntry,
    SubmissionBucket,
    SubmissionsOverTimeResponse,
)
from app.utils.logger import get_logger

logger = get_logger(__name__)


class AdminService:
    """Encapsulates all admin-dashboard business logic."""

    def __init__(self, db: AsyncClient, redis: aioredis.Redis):
        self.db = db
        self.redis = redis

    # ------------------------------------------------------------------
    # Analytics
    # ------------------------------------------------------------------

    async def get_analytics(self) -> AdminAnalytics:
        users_resp = await (
            self.db.table("profiles")
            .select("id", count="exact", head=True)
            .execute()
        )
        teams_resp = await (
            self.db.table("teams")
            .select("id", count="exact", head=True)
            .execute()
        )
        subs_resp = await (
            self.db.table("submissions")
            .select("id", count="exact", head=True)
            .execute()
        )
        accepted_resp = await (
            self.db.table("submissions")
            .select("id", count="exact", head=True)
            .eq("status", "accepted")
            .execute()
        )
        rejected_resp = await (
            self.db.table("submissions")
            .select("id", count="exact", head=True)
            .eq("status", "rejected")
            .execute()
        )

        # Celery queue length via Redis LLEN
        try:
            queue_len = await self.redis.llen("process_submission")
        except Exception:
            queue_len = 0

        return AdminAnalytics(
            total_users=users_resp.count or 0,
            total_teams=teams_resp.count or 0,
            total_submissions=subs_resp.count or 0,
            accepted_submissions=accepted_resp.count or 0,
            rejected_submissions=rejected_resp.count or 0,
            jobs_in_queue=queue_len,
        )

    # ------------------------------------------------------------------
    # Submissions over time (hourly buckets)
    # ------------------------------------------------------------------

    async def get_submissions_over_time(self) -> SubmissionsOverTimeResponse:
        """Return hourly submission counts.

        Fetches all submissions (id, status, created_at) and buckets
        them by hour on the server side.
        """
        response = await (
            self.db.table("submissions")
            .select("status, created_at")
            .order("created_at", desc=False)
            .execute()
        )

        buckets: dict[str, dict[str, int]] = defaultdict(
            lambda: {"total": 0, "accepted": 0, "rejected": 0}
        )

        for row in response.data or []:
            created = row["created_at"]
            # Truncate to hour
            try:
                dt = datetime.fromisoformat(created)
                hour_key = dt.strftime("%Y-%m-%dT%H:00:00")
                if dt.tzinfo:
                    hour_key += "+00:00"
            except Exception:
                continue

            buckets[hour_key]["total"] += 1
            status = row.get("status", "")
            if status == "accepted":
                buckets[hour_key]["accepted"] += 1
            elif status == "rejected":
                buckets[hour_key]["rejected"] += 1

        sorted_hours = sorted(buckets.keys())

        return SubmissionsOverTimeResponse(
            buckets=[
                SubmissionBucket(
                    hour=h,
                    total=buckets[h]["total"],
                    accepted=buckets[h]["accepted"],
                    rejected=buckets[h]["rejected"],
                )
                for h in sorted_hours
            ]
        )

    # ------------------------------------------------------------------
    # Teams leaderboard (sorted by best_score DESC)
    # ------------------------------------------------------------------

    async def get_teams(self) -> list[AdminTeamEntry]:
        """Return all teams sorted by best_score descending, with member counts."""
        teams_resp = await (
            self.db.table("teams")
            .select("id, name, best_score, submissions_count, github_repo_link, created_at")
            .order("best_score", desc=True)
            .execute()
        )

        result: list[AdminTeamEntry] = []
        for team in teams_resp.data or []:
            count_resp = await (
                self.db.table("profiles")
                .select("id", count="exact", head=True)
                .eq("team_id", team["id"])
                .execute()
            )
            result.append(
                AdminTeamEntry(
                    id=team["id"],
                    name=team["name"],
                    best_score=team.get("best_score") or 0.0,
                    submissions_count=team.get("submissions_count") or 0,
                    github_repo_link=team.get("github_repo_link"),
                    member_count=count_resp.count or 0,
                    created_at=team["created_at"],
                )
            )

        return result


def get_admin_service(db: SupabaseDbDep, redis: RedisDep) -> AdminService:
    """Dependency provider for AdminService."""
    return AdminService(db, redis)
