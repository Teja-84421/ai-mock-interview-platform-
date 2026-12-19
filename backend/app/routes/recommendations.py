from flask import Blueprint, g

from ..middleware.authentication import require_auth
from ..schemas.requests import RecommendationPatch
from ..services.ai import recommendation_engine as engine
from ..services.recommendation_service import refresh_recommendations
from ..services.supabase import repository as repo
from ..utils.rate_limit import ai_rate_limit
from ..utils.responses import ok
from ..utils.validation import parse_body

bp = Blueprint("recommendations", __name__)


@bp.get("/recommendations")
@require_auth
def list_recommendations():
    rows = repo.select("recommendations", {"user_id": g.user_id}, order="priority")
    return ok(rows)


@bp.post("/recommendations/refresh")
@require_auth
@ai_rate_limit()
def refresh():
    return ok(refresh_recommendations(g.user_id))


@bp.patch("/recommendations/<rec_id>")
@require_auth
def patch_recommendation(rec_id):
    repo.require_one("recommendations", {"id": rec_id, "user_id": g.user_id}, columns="id", what="Recommendation")
    body = parse_body(RecommendationPatch)
    return ok(repo.update("recommendations", {"id": rec_id, "user_id": g.user_id}, {"status": body.status})[0])


@bp.post("/recommendations/<rec_id>/practice")
@require_auth
@ai_rate_limit()
def practice(rec_id):
    rec = repo.require_one("recommendations", {"id": rec_id, "user_id": g.user_id}, what="Recommendation")
    questions = engine.generate_practice_questions(rec["topic"], rec.get("subtopics") or [], rec.get("missing_concepts") or [])
    updated = repo.update("recommendations", {"id": rec_id, "user_id": g.user_id}, {"practice_questions": questions})[0]
    return ok(updated)
