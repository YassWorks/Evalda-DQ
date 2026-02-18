"""
JWT verification dependency for FastAPI.

Decodes Supabase-issued JWTs (HS256) and resolves the caller's team_id
from the `profiles` table so every protected route gets a verified identity.
"""

from __future__ import annotations

from dataclasses import dataclass

import jwt
from fastapi import Depends, HTTPException, Request, status
from jwt.exceptions import ExpiredSignatureError, InvalidTokenError

from app.src.config import Settings, get_settings
from app.src.supabase_client import get_supabase


# ── Data structures ─────────────────────────────────────────


@dataclass(frozen=True, slots=True)
class TokenPayload:
    user_id: str
    email: str
    team_id: str | None


# ── Helpers ─────────────────────────────────────────────────


def _extract_bearer_token(request: Request) -> str:
    """Pull the raw JWT string from the Authorization header."""
    auth_header: str | None = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed Authorization header",
        )
    return auth_header.removeprefix("Bearer ").strip()


def _decode_jwt(token: str, secret: str) -> dict:
    """Decode and verify the Supabase JWT."""
    try:
        payload: dict = jwt.decode(
            token,
            secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"require": ["exp", "sub"]},
        )
    except ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
        )
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {exc}",
        )
    return payload


async def _resolve_team_id(user_id: str) -> str | None:
    """Look up the caller's team_id from the profiles table."""
    supabase = get_supabase()
    result = (
        supabase.table("profiles")
        .select("team_id")
        .eq("id", user_id)
        .single()
        .execute()
    )
    if result.data:
        return result.data.get("team_id")
    return None


# ── FastAPI dependency ──────────────────────────────────────


async def get_current_user(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> TokenPayload:
    """
    Dependency that authenticates the request and returns a ``TokenPayload``.

    Usage::

        @router.post("/submit")
        async def submit(user: TokenPayload = Depends(get_current_user)):
            ...
    """
    token = _extract_bearer_token(request)
    claims = _decode_jwt(token, settings.supabase_jwt_secret)

    user_id: str = claims["sub"]
    email: str = claims.get("email", "")
    team_id = await _resolve_team_id(user_id)

    return TokenPayload(user_id=user_id, email=email, team_id=team_id)
