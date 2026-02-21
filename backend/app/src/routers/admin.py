from fastapi import APIRouter, Depends, Request, Query, HTTPException
from app.src.auth.rules import get_current_user
from app.src.auth.limiter import limiter
from app.src.db.client import SupabaseDbDep, RedisDep
from app.utils.logger import get_logger
from supabase import AsyncClient
import redis.asyncio as aioredis

router = APIRouter(prefix="/admin", tags=["Admin"])
logger = get_logger(__name__)


# ---------------------------------------------------------------------------
# Admin guard — reused by every endpoint in this router
# ---------------------------------------------------------------------------

async def require_admin(db: SupabaseDbDep, current_user=Depends(get_current_user)):
    """Verify the caller has admin role. Returns the user or raises 403."""
    response = await (
        db.table("profiles")
        .select("role")
        .eq("id", current_user.id)
        .single()
        .execute()
    )
    if not response.data or response.data["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return current_user


# ---------------------------------------------------------------------------
# Leaderboard (full — non-anonymous, with github links)
# ---------------------------------------------------------------------------

@router.get("/leaderboard")
@limiter.limit("30/minute")
async def admin_leaderboard(
    request: Request,
    db: SupabaseDbDep = None,
    _admin=Depends(require_admin),
):
    """Full leaderboard with team names and GitHub links. Admin only."""
    response = await (
        db.table("teams")
        .select("id, name, best_score, submissions_count, github_repo_link")
        .order("best_score", desc=True)
        .execute()
    )
    teams = response.data or []
    return [
        {
            "rank": idx,
            "team_id": t["id"],
            "team_name": t["name"],
            "best_score": t.get("best_score") or 0.0,
            "submissions_count": t.get("submissions_count") or 0,
            "github_repo_link": t.get("github_repo_link"),
        }
        for idx, t in enumerate(teams, start=1)
    ]


# ---------------------------------------------------------------------------
# Queue status (Celery / Redis)
# ---------------------------------------------------------------------------

@router.get("/queue")
@limiter.limit("30/minute")
async def admin_queue_status(
    request: Request,
    redis: RedisDep = None,
    _admin=Depends(require_admin),
):
    """Current job queue depth and active workers."""
    # Celery pushes to a Redis list named "process_submission"
    queue_length = await redis.llen("process_submission")

    # Active tasks tracked by Celery inspect isn't available here,
    # but we can count running verdict streams as a proxy for active jobs.
    active_keys = []
    cursor = 0
    while True:
        cursor, keys = await redis.scan(cursor, match="verdict_stream:*", count=100)
        active_keys.extend(keys)
        if cursor == 0:
            break

    return {
        "queued": queue_length,
        "active_streams": len(active_keys),
    }


# ---------------------------------------------------------------------------
# Failed / rejected submissions
# ---------------------------------------------------------------------------

@router.get("/submissions/failed")
@limiter.limit("30/minute")
async def admin_failed_submissions(
    request: Request,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: SupabaseDbDep = None,
    _admin=Depends(require_admin),
):
    """Paginated list of rejected submissions with user/team context."""
    from_index = (page - 1) * page_size
    to_index = from_index + page_size - 1

    response = await (
        db.table("submissions")
        .select(
            "id, user_id, team_id, status, created_at, size, accuracy, latency, final_score, s3_key",
            count="exact",
        )
        .eq("status", "rejected")
        .order("created_at", desc=True)
        .range(from_index, to_index)
        .execute()
    )

    submissions = response.data or []

    # Enrich with user email and team name
    enriched = []
    for sub in submissions:
        user_email = None
        team_name = None
        if sub.get("user_id"):
            try:
                u = await db.table("profiles").select("email").eq("id", sub["user_id"]).single().execute()
                user_email = u.data["email"] if u.data else None
            except Exception:
                pass
        if sub.get("team_id"):
            try:
                t = await db.table("teams").select("name").eq("id", sub["team_id"]).single().execute()
                team_name = t.data["name"] if t.data else None
            except Exception:
                pass
        enriched.append({**sub, "user_email": user_email, "team_name": team_name})

    return {
        "data": enriched,
        "total": response.count,
        "page": page,
        "page_size": page_size,
    }


# ---------------------------------------------------------------------------
# Analytics / stats
# ---------------------------------------------------------------------------

@router.get("/analytics")
@limiter.limit("30/minute")
async def admin_analytics(
    request: Request,
    db: SupabaseDbDep = None,
    _admin=Depends(require_admin),
):
    """Aggregated analytics for the admin dashboard."""
    # --- submission status breakdown ---
    all_subs = await db.table("submissions").select("status", count="exact").execute()
    total_submissions = all_subs.count or 0

    accepted = await db.table("submissions").select("id", count="exact").eq("status", "accepted").execute()
    rejected = await db.table("submissions").select("id", count="exact").eq("status", "rejected").execute()
    pending = await db.table("submissions").select("id", count="exact").eq("status", "pending").execute()
    processing = await db.table("submissions").select("id", count="exact").eq("status", "processing").execute()

    status_breakdown = {
        "accepted": accepted.count or 0,
        "rejected": rejected.count or 0,
        "pending": pending.count or 0,
        "processing": processing.count or 0,
        "total": total_submissions,
    }

    # --- team stats ---
    teams_resp = await db.table("teams").select("id, name, best_score, submissions_count").order("submissions_count", desc=True).execute()
    teams = teams_resp.data or []

    # --- per-team submission counts (top 15 for the chart) ---
    team_activity = [
        {"team_name": t["name"], "submissions": t["submissions_count"], "best_score": t.get("best_score") or 0.0}
        for t in teams[:15]
    ]

    # --- user count ---
    users_resp = await db.table("profiles").select("id", count="exact").execute()
    total_users = users_resp.count or 0

    # --- submissions over time (hourly buckets from created_at) ---
    timeline_resp = await (
        db.table("submissions")
        .select("created_at, status")
        .order("created_at", desc=False)
        .execute()
    )
    timeline_raw = timeline_resp.data or []

    # Bucket into hours
    from collections import defaultdict
    from datetime import datetime
    hourly: dict[str, dict] = defaultdict(lambda: {"accepted": 0, "rejected": 0, "total": 0})
    for row in timeline_raw:
        try:
            dt = datetime.fromisoformat(row["created_at"].replace("Z", "+00:00"))
            bucket = dt.strftime("%Y-%m-%d %H:00")
            hourly[bucket]["total"] += 1
            status = row.get("status", "")
            if status in ("accepted", "rejected"):
                hourly[bucket][status] += 1
        except Exception:
            continue

    submissions_timeline = [
        {"hour": k, **v} for k, v in sorted(hourly.items())
    ]

    # --- score distribution (buckets of 0.1) ---
    scores = [t.get("best_score") or 0.0 for t in teams if (t.get("best_score") or 0) > 0]
    score_buckets: dict[str, int] = defaultdict(int)
    for s in scores:
        bucket = f"{int(s * 10) / 10:.1f}"
        score_buckets[bucket] += 1
    score_distribution = [
        {"range": k, "count": v} for k, v in sorted(score_buckets.items())
    ]

    return {
        "status_breakdown": status_breakdown,
        "team_activity": team_activity,
        "submissions_timeline": submissions_timeline,
        "score_distribution": score_distribution,
        "total_users": total_users,
        "total_teams": len(teams),
        "total_submissions": total_submissions,
    }
