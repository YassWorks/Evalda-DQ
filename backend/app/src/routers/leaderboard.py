from fastapi import APIRouter, Depends, Request
from slowapi.util import get_remote_address

from app.src.auth.limiter import limiter
from app.src.auth.rules import try_extract_user_id
from app.src.models.leaderboard import LeaderboardResponse
from app.src.services.leaderboard_service import (
    LeaderboardService,
    get_leaderboard_service,
)

router = APIRouter(tags=["Leaderboard"])


@router.get("/leaderboard", response_model=LeaderboardResponse)
@limiter.limit("10/minute", key_func=get_remote_address)
async def get_leaderboard(
    request: Request,
    service: LeaderboardService = Depends(get_leaderboard_service),
):
    """
    Public leaderboard endpoint.

    * Authenticated callers see their own team name; everyone else is anonymous.
    * During the blind window (last N hours of the competition) scores are
      frozen at the pre-blind snapshot stored in Redis.
    """
    caller_user_id = try_extract_user_id(request)
    return await service.get_leaderboard(caller_user_id)
