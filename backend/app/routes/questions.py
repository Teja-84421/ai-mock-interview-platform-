from datetime import datetime, timezone

from flask import Blueprint, g

from ..middleware.authentication import require_auth
from ..schemas.requests import AnswerSave
from ..services.supabase import repository as repo
from ..utils.errors import Conflict
from ..utils.responses import ok
from ..utils.validation import parse_body
from .interviews import owned_interview

bp = Blueprint("questions", __name__)


@bp.get("/interviews/<interview_id>/questions")
@require_auth
def list_questions(interview_id):
    owned_interview(interview_id)
    rows = repo.select("interview_questions", {"interview_id": interview_id, "user_id": g.user_id}, order="position")
    return ok([{k: q[k] for k in ("id", "position", "question_text", "topic", "category")} for q in rows])


@bp.put("/interviews/<interview_id>/questions/<question_id>/answer")
@require_auth
def save_answer(interview_id, question_id):
    interview = owned_interview(interview_id)
    # The question must belong to this interview AND this user: blocks answering someone else's questions.
    repo.require_one("interview_questions", {"id": question_id, "interview_id": interview_id, "user_id": g.user_id},
                     columns="id", what="Question")
    if interview["status"] in ("completed", "abandoned"):
        raise Conflict(f"This interview is {interview['status']} and can no longer be changed.")
    body = parse_body(AnswerSave)
    if interview["status"] == "not_started":
        repo.update("interviews", {"id": interview_id, "user_id": g.user_id},
                    {"status": "in_progress", "started_at": datetime.now(timezone.utc).isoformat()})
    row = repo.upsert("interview_answers", {
        "question_id": question_id, "interview_id": interview_id, "user_id": g.user_id,
        "answer_text": body.answer_text, "updated_at": datetime.now(timezone.utc).isoformat()}, "question_id")[0]
    return ok({"question_id": question_id, "saved": True, "updated_at": row["updated_at"]})
