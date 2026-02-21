import jwt
from fastapi import Request, HTTPException
from slowapi import Limiter
from app.src.settings.settings import settings


def _get_jwt_secret() -> str:
    secret = settings.SUPABASE_JWT_SECRET
    if not secret:
        raise RuntimeError(
            "SUPABASE_JWT_SECRET is not configured. "
            "Set it in your environment / .env file."
        )
    return secret


def get_user_id_from_header(request: Request) -> str:
    """
    1. Checks for Authorization header.
    2. Decodes *and verifies* the JWT to extract the User ID (sub).
    3. Returns User ID as the rate limit key.

    The token signature is verified using the Supabase JWT secret so that
    an attacker cannot forge a token with an arbitrary `sub` to bypass or
    abuse per-user rate limits.
    """
    authorization = request.headers.get("Authorization")

    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            _get_jwt_secret(),
            algorithms=["HS256"],
            options={"require": ["sub"]},
        )

        user_id = payload.get("sub")

        if not user_id:
            raise HTTPException(status_code=401, detail="Token missing User ID")

        return user_id

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Authorization Header")


# singleton limiter.
limiter = Limiter(key_func=get_user_id_from_header)
