from fastapi import APIRouter, Depends, HTTPException, Request

from app.src.auth.limiter import limiter
from app.src.auth.rules import get_current_user
from app.src.db.client import SupabaseDbDep
from app.src.models.admin import (
    AdminAnalytics,
    SubmissionsOverTimeResponse,
    AdminTeamEntry,
)
from app.src.services.admin_service import AdminService, get_admin_service
from app.utils.logger import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/admin", tags=["Admin"])


async def require_admin(db: SupabaseDbDep, current_user=Depends(get_current_user)):
    """
    Dependency that enforces admin role.

    1. Authenticates the user via Supabase token verification (get_current_user).
    2. Queries the profiles table for the role column.
    3. Rejects non-admin users with 403.
    """
    response = await (
        db.table("profiles")
        .select("role")
        .eq("id", current_user.id)
        .single()
        .execute()
    )

    if not response.data or response.data.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")

    return current_user


@router.get("/analytics", response_model=AdminAnalytics)
@limiter.limit("30/minute")
async def get_analytics(
    request: Request,
    _admin=Depends(require_admin),
    service: AdminService = Depends(get_admin_service),
):
    """Return platform-wide analytics for the admin dashboard."""
    return await service.get_analytics()


@router.get("/submissions-over-time", response_model=SubmissionsOverTimeResponse)
@limiter.limit("30/minute")
async def get_submissions_over_time(
    request: Request,
    _admin=Depends(require_admin),
    service: AdminService = Depends(get_admin_service),
):
    """Return hourly submission counts for the chart."""
    return await service.get_submissions_over_time()


@router.get("/teams", response_model=list[AdminTeamEntry])
@limiter.limit("30/minute")
async def get_teams(
    request: Request,
    _admin=Depends(require_admin),
    service: AdminService = Depends(get_admin_service),
):
    """Return all teams sorted by best score (leaderboard view)."""
    return await service.get_teams()
