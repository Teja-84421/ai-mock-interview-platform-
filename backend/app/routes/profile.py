from flask import Blueprint, g

from ..middleware.authentication import require_auth
from ..schemas.requests import ProfileUpdate
from ..services.supabase import repository as repo
from ..utils.errors import ValidationFailed
from ..utils.responses import ok
from ..utils.validation import parse_body
from .auth import ensure_profile
from .resumes import resume_view

bp = Blueprint("profile", __name__)


def _payload(profile: dict) -> dict:
    primary = repo.get_one("resumes", {"user_id": g.user_id, "is_primary": True})
    return {**profile, "email": profile.get("email") or g.user_email,
            "primary_resume": resume_view(primary) if primary else None}


@bp.get("/profile")
@require_auth
def get_profile():
    return ok(_payload(ensure_profile(g.user_id, g.user_email)))


@bp.put("/profile")
@require_auth
def update_profile():
    body = parse_body(ProfileUpdate)
    values = body.model_dump(exclude_unset=True)
    if not values:
        raise ValidationFailed("No editable fields were provided.")
    ensure_profile(g.user_id, g.user_email)
    rows = repo.update("profiles", {"id": g.user_id}, values)
    return ok(_payload(rows[0]))
