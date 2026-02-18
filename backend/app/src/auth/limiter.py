import jwt
from fastapi import Request, HTTPException
from slowapi import Limiter


def get_user_id_from_header(request: Request):
    """
    1. Checks for Authorization header.
    2. Decodes the JWT (unverified) to extract the User ID (sub).
    3. Returns User ID as the rate limit key.
    """
    authorization = request.headers.get("Authorization")

    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization Header")

    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(token, options={"verify_signature": False})

        user_id = payload.get("sub")

        if not user_id:
            raise HTTPException(status_code=401, detail="Token missing User ID")

        return user_id

    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Authorization Header")


# singleton limiter.
limiter = Limiter(key_func=get_user_id_from_header)
