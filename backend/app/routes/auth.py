from flask import Blueprint, g

from ..middleware.authentication import require_auth
from ..services.supabase import repository as repo
from ..utils.responses import ok

bp = Blueprint("auth", __name__)


def ensure_profile(user_id: str, email: str | None) -> dict:
    profile = repo.get_one("profiles", {"id": user_id})
    if profile is None:  # the DB trigger normally creates this row; recover if it did not run
        profile = repo.insert("profiles", {"id": user_id, "email": email, "technical_skills": []})[0]
    return profile


@bp.get("/auth/me")
@require_auth
def me():
    """Validates the session server-side and returns the authenticated user's profile."""
    return ok({"id": g.user_id, "email": g.user_email, "profile": ensure_profile(g.user_id, g.user_email)})
