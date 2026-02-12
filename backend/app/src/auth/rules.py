from fastapi import Header, HTTPException
from typing import Annotated
from app.src.db.client import db
from app.utils.logger import get_logger

logger = get_logger(__name__)


async def get_current_user(authorization: Annotated[str | None, Header()] = None):
    """
    1. Grabs the 'Authorization' header (Bearer <token>).
    2. Sends it to Supabase Auth to verify validity.
    3. Returns the user if valid, crashes if not.
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    try:
        token = authorization.split(" ")[1]  # remove "Bearer"

        user_response = db.auth.get_user(token)

        if not user_response.user:
            raise HTTPException(status_code=401, detail="Invalid Token")

        return user_response.user

    except Exception as e:
        logger.error(f"Error verifying token: {e}")
        raise HTTPException(status_code=401, detail="Invalid or Expired Token")


async def get_current_team_for_user(
    authorization: Annotated[str | None, Header()] = None,
):
    """
    1. Grabs the 'Authorization' header (Bearer <token>).
    2. Sends it to Supabase Auth to verify validity.
    3. Returns the user's team if valid, crashes if not.
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    user = await get_current_user(authorization)

    team_id = (
        db.table("profiles")
        .select("team_id")
        .eq("id", user.id)
        .single()
        .execute()
        .data.get("team_id")
    )

    return team_id


async def get_current_user_role(
    authorization: Annotated[str | None, Header()] = None,
):
    """
    1. Grabs the 'Authorization' header (Bearer <token>).
    2. Sends it to Supabase Auth to verify validity.
    3. Returns the user's role if valid, crashes if not.
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    user = await get_current_user(authorization)

    role = (
        db.table("profiles")
        .select("role")
        .eq("id", user.id)
        .single()
        .execute()
        .data.get("role")
    )

    return role
