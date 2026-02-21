import jwt
from fastapi import Header, HTTPException, Request, WebSocket
from typing import Annotated, Optional
from app.src.db.client import SupabaseDbDep
from app.utils.logger import get_logger
from supabase import AsyncClient

logger = get_logger(__name__)


AuthorizationHeader = Annotated[str | None, Header()]


def try_extract_user_id(request: Request) -> Optional[str]:
    """
    Best-effort extraction of the user ID (sub) from the Authorization header.
    Returns None silently when there is no valid header (public visitor).

    The token signature is verified so that an attacker cannot spoof another
    user's identity for leaderboard personalisation or any other purpose.
    """
    from app.src.settings.settings import settings

    authorization = request.headers.get("Authorization")
    if not authorization:
        return None
    try:
        secret = settings.SUPABASE_JWT_SECRET
        if not secret:
            return None
        token = authorization.split(" ")[1]
        payload = jwt.decode(token, secret, algorithms=["HS256"])
        return payload.get("sub")
    except Exception:
        return None


async def get_current_user(db: SupabaseDbDep, authorization: AuthorizationHeader):
    """
    1. Grabs the 'Authorization' header (Bearer <token>).
    2. Sends it to Supabase Auth to verify validity.
    3. Returns the user if valid, crashes if not.
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    try:
        token = authorization.split(" ")[1]  # remove "Bearer"

        user_response = await db.auth.get_user(token)

        if not user_response.user:
            raise HTTPException(status_code=401, detail="Invalid Token")

        return user_response.user

    except Exception as e:
        logger.error(f"Error verifying token: {e}")
        raise HTTPException(status_code=401, detail="Invalid or Expired Token")


async def authenticate_websocket(websocket: WebSocket, db: AsyncClient):
    """
    WebSocket authentication - call AFTER websocket.accept().
    Checks the Authorization header first, then falls back to a 'token' query parameter
    Returns user object if valid, None if invalid.
    """
    try:
        authorization = websocket.headers.get("authorization")
        token = None

        if authorization:
            token = authorization.split(" ")[1]  # remove "Bearer"
        else:
            token = websocket.query_params.get("token")

        if not token:
            logger.error("WebSocket connection missing auth token")
            return None

        user_response = await db.auth.get_user(token)

        if not user_response.user:
            logger.error("WebSocket authentication failed: Invalid Token")
            return None

        logger.info(f"WebSocket authenticated user: {user_response.user.id}")
        return user_response.user

    except Exception as e:
        logger.error(f"Error verifying WebSocket token: {e}")
        return None
