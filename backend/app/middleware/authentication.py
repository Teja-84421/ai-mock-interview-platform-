"""Bearer-token authentication for protected endpoints.

The user id always comes from the verified token, never from the request body or query string.
"""
from functools import wraps

import jwt
from flask import current_app, g, request

from ..services.supabase.client import get_client
from ..utils.errors import AppError, AuthError


def _extract_token() -> str:
    header = request.headers.get("Authorization", "")
    parts = header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1]:
        raise AuthError("Missing or malformed Authorization header.")
    return parts[1]


def verify_token(token: str) -> dict:
    secret = current_app.config.get("SUPABASE_JWT_SECRET")
    if secret:
        try:
            claims = jwt.decode(token, secret, algorithms=["HS256"], audience="authenticated")
        except jwt.ExpiredSignatureError:
            raise AuthError("Your session has expired. Please sign in again.", code="session_expired")
        except jwt.PyJWTError:
            raise AuthError("Invalid authentication token.")
        if not claims.get("sub"):
            raise AuthError("Invalid authentication token.")
        return {"id": claims["sub"], "email": claims.get("email")}
    try:
        res = get_client().auth.get_user(token)
        user = getattr(res, "user", None)
    except AppError:  # e.g. Supabase not configured: surface the real problem
        raise
    except Exception:
        raise AuthError("Invalid or expired authentication token.", code="session_expired")
    if user is None or not getattr(user, "id", None):
        raise AuthError("Invalid or expired authentication token.", code="session_expired")
    return {"id": str(user.id), "email": getattr(user, "email", None)}


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = verify_token(_extract_token())
        g.user_id = user["id"]
        g.user_email = user["email"]
        return fn(*args, **kwargs)
    return wrapper
