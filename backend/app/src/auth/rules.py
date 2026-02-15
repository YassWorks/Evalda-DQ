from fastapi import Header, HTTPException
from typing import Annotated
from app.src.db.client import SupabaseDbDep
from app.utils.logger import get_logger

logger = get_logger(__name__)


AuthorizationHeader = Annotated[str | None, Header()]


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
