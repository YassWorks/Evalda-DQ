import jwt
import time
import threading
import urllib.request
import json
from jwt import PyJWK
from fastapi import Request, HTTPException
from slowapi import Limiter
from app.src.settings.settings import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

# ---------------------------------------------------------------------------
# JWKS cache – fetched from Supabase, refreshed every 5 minutes at most.
# ---------------------------------------------------------------------------
_jwks_cache: dict = {"keys": [], "fetched_at": 0.0}
_jwks_lock = threading.Lock()
_JWKS_TTL = 300  # seconds


def _jwks_url() -> str:
    base = settings.SUPABASE_URL
    if not base:
        raise RuntimeError("SUPABASE_URL is not configured.")
    return f"{base.rstrip('/')}/auth/v1/.well-known/jwks.json"


def _refresh_jwks() -> list:
    """Fetch the JWKS from Supabase and update the cache."""
    url = _jwks_url()
    try:
        with urllib.request.urlopen(url, timeout=5) as resp:
            data = json.loads(resp.read())
        keys = data.get("keys", [])
        _jwks_cache["keys"] = keys
        _jwks_cache["fetched_at"] = time.monotonic()
        logger.info(f"Refreshed JWKS from Supabase ({len(keys)} key(s))")
        return keys
    except Exception as e:
        logger.error(f"Failed to fetch JWKS: {e}")
        # Return stale keys if we have them, otherwise re-raise
        if _jwks_cache["keys"]:
            return _jwks_cache["keys"]
        raise


def _get_jwks() -> list:
    """Return cached JWKS keys, refreshing if stale."""
    now = time.monotonic()
    if now - _jwks_cache["fetched_at"] < _JWKS_TTL and _jwks_cache["keys"]:
        return _jwks_cache["keys"]
    with _jwks_lock:
        # Double-check after acquiring lock
        if now - _jwks_cache["fetched_at"] < _JWKS_TTL and _jwks_cache["keys"]:
            return _jwks_cache["keys"]
        return _refresh_jwks()


def _decode_and_verify(token: str) -> dict:
    """
    Verify a Supabase JWT using the project's JWKS.

    Falls back to the legacy HS256 shared secret (SUPABASE_JWT_SECRET) when
    the JWKS route isn't available or the token uses HS256.
    """
    # Read the token header to determine the algorithm / kid
    try:
        header = jwt.get_unverified_header(token)
    except jwt.exceptions.DecodeError:
        raise jwt.InvalidTokenError("Malformed token header")

    alg = header.get("alg", "")
    kid = header.get("kid")

    # --- Asymmetric (ES256 / RS256 etc.) via JWKS ---
    if alg != "HS256":
        jwks_keys = _get_jwks()
        # Find the matching key by kid
        matched = None
        for k in jwks_keys:
            if kid and k.get("kid") == kid:
                matched = k
                break
        if matched is None and len(jwks_keys) == 1:
            matched = jwks_keys[0]
        if matched is None:
            raise jwt.InvalidTokenError(f"No JWKS key found for kid={kid}")

        public_key = PyJWK(matched).key
        return jwt.decode(
            token,
            public_key,
            algorithms=[alg],
            options={"require": ["sub"]},
            audience="authenticated",
        )

    # --- Legacy HS256 via shared secret ---
    secret = settings.SUPABASE_JWT_SECRET
    if not secret:
        raise RuntimeError(
            "Token uses HS256 but SUPABASE_JWT_SECRET is not configured."
        )
    return jwt.decode(
        token,
        secret,
        algorithms=["HS256"],
        options={"require": ["sub"]},
        audience="authenticated",
    )


def get_user_id_from_header(request: Request) -> str:
    """
    1. Checks for Authorization header.
    2. Decodes *and verifies* the JWT to extract the User ID (sub).
    3. Returns User ID as the rate limit key.

    The token signature is verified using Supabase's JWKS (or the legacy
    HS256 shared secret) so that an attacker cannot forge a token with an
    arbitrary ``sub`` to bypass or abuse per-user rate limits.
    """
    authorization = request.headers.get("Authorization")

    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    try:
        token = authorization.split(" ")[1]
        payload = _decode_and_verify(token)

        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token missing User ID")

        return user_id

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Authorization Header")


# singleton limiter.
limiter = Limiter(key_func=get_user_id_from_header)
