from datetime import datetime, timezone

from flask import Blueprint, current_app, g, request

from ..middleware.authentication import require_auth
from ..schemas.requests import InterviewCreate
from ..services.ai import question_generator
from ..services.ai.provider import get_provider
from ..services.supabase import repository as repo
from ..utils.constants import DIFFICULTIES, INTERVIEW_TYPES
from ..utils.errors import Conflict, ValidationFailed
from ..utils.pagination import page_meta, parse_pagination
from ..utils.rate_limit import ai_rate_limit
from ..utils.responses import ok
from ..utils.validation import parse_body

bp = Blueprint("interviews", __name__)
STATUSES = ["not_started", "in_progress", "completed", "abandoned"]
TYPE_LABEL = {"technical": "Technical", "hr": "HR", "mixed": "Mixed", "resume": "Resume-based", "subject": "Subject-based"}


def owned_interview(interview_id: str) -> dict:
    return repo.require_one("interviews", {"id": interview_id, "user_id": g.user_id}, what="Interview")


def _resume_context(resume_id: str) -> str:
    resume = repo.require_one("resumes", {"id": resume_id, "user_id": g.user_id}, what="Resume")
    skills = repo.select("resume_skills", {"resume_id": resume_id})
    lines = ["Skills: " + ", ".join(s["skill"] for s in skills if s["category"] == "skill"),
             "Languages: " + ", ".join(s["skill"] for s in skills if s["category"] == "language")]
    for label in ("education", "projects", "experience", "certifications"):
        if resume.get(label):
            lines.append(f"{label.title()}: " + " | ".join(resume[label][:6]))
    return "\n".join(lines)[:5000]


def _view(interview: dict, questions=None, answers=None) -> dict:
    out = dict(interview)
    if questions is not None:
        out["questions"] = [{k: q[k] for k in ("id", "position", "question_text", "topic", "category")} for q in questions]
        out["answers"] = {a["question_id"]: a["answer_text"] for a in (answers or [])}
    return out


@bp.post("/interviews")
@require_auth
@ai_rate_limit()
def create_interview():
    body = parse_body(InterviewCreate)
    provider = get_provider()  # fail fast with a clear message when AI is not configured
    role = body.custom_role.strip() if body.role == "Other" else body.role
    resume_ctx = _resume_context(str(body.resume_id)) if body.resume_id else ""
    weak = [r["topic"] for r in repo.select("recommendations", {"user_id": g.user_id, "status": "active"},
                                            columns="topic", order="priority", limit=3)]
    questions = question_generator.generate_questions(
        role=role, interview_type=body.interview_type, difficulty=body.difficulty, count=body.question_count,
        topics=body.topics, resume_context=resume_ctx, weak_topics=weak, provider=provider,
        workers=current_app.config["AI_QUESTION_WORKERS"])

    interview = repo.insert("interviews", {
        "user_id": g.user_id, "resume_id": str(body.resume_id) if body.resume_id else None,
        "title": f"{role} – {TYPE_LABEL[body.interview_type]} interview", "role": role,
        "interview_type": body.interview_type, "difficulty": body.difficulty,
        "question_count": body.question_count, "duration_minutes": body.duration_minutes,
        "answer_mode": body.answer_mode, "topics": body.topics, "status": "not_started"})[0]
    try:
        rows = repo.insert("interview_questions", [
            {"interview_id": interview["id"], "user_id": g.user_id, "position": i, "question_text": q.question,
             "topic": q.topic, "category": q.category} for i, q in enumerate(questions, start=1)])
        by_pos = {r["position"]: r for r in rows}
        repo.insert("question_rubrics", [
            {"question_id": by_pos[i]["id"], "expected_concepts": q.expected_concepts,
             "evaluation_criteria": q.evaluation_criteria} for i, q in enumerate(questions, start=1)])
    except Exception:
        repo.delete("interviews", {"id": interview["id"], "user_id": g.user_id})
        raise
    return ok(_view(interview, sorted(rows, key=lambda r: r["position"]), []), 201)


@bp.get("/interviews")
@require_auth
def list_interviews():
    page, size = parse_pagination(request.args)
    filters = {"user_id": g.user_id}
    status, itype, difficulty = (request.args.get(k) for k in ("status", "interview_type", "difficulty"))
    for key, val, allowed in (("status", status, STATUSES), ("interview_type", itype, INTERVIEW_TYPES),
                              ("difficulty", difficulty, DIFFICULTIES)):
        if val:
            if val not in allowed:
                raise ValidationFailed(f"Invalid {key} filter.")
            filters[key] = val
    q = (request.args.get("q") or "").strip()[:80]
    rows, total = repo.select("interviews", filters, search=("title", q) if q else None, order="created_at",
                              desc=True, limit=size, offset=(page - 1) * size, count=True)
    reports = {r["interview_id"]: r["overall_score"] for r in repo.select(
        "interview_reports", {"user_id": g.user_id}, columns="interview_id,overall_score",
        in_filters={"interview_id": [r["id"] for r in rows]})} if rows else {}
    items = [{**r, "overall_score": reports.get(r["id"])} for r in rows]
    return ok(items, meta=page_meta(page, size, total))


@bp.get("/interviews/<interview_id>")
@require_auth
def get_interview(interview_id):
    interview = owned_interview(interview_id)
    questions = repo.select("interview_questions", {"interview_id": interview_id, "user_id": g.user_id}, order="position")
    answers = repo.select("interview_answers", {"interview_id": interview_id, "user_id": g.user_id})
    return ok(_view(interview, questions, answers))  # expected answers/rubrics are never included


@bp.post("/interviews/<interview_id>/start")
@require_auth
def start_interview(interview_id):
    interview = owned_interview(interview_id)
    if interview["status"] in ("completed", "abandoned"):
        raise Conflict(f"This interview is already {interview['status']}.")
    if interview["status"] == "not_started":
        interview = repo.update("interviews", {"id": interview_id, "user_id": g.user_id},
                                {"status": "in_progress", "started_at": datetime.now(timezone.utc).isoformat()})[0]
    return ok(interview)


@bp.post("/interviews/<interview_id>/abandon")
@require_auth
def abandon_interview(interview_id):
    interview = owned_interview(interview_id)
    if interview["status"] in ("completed", "abandoned"):
        raise Conflict(f"This interview is already {interview['status']}.")
    return ok(repo.update("interviews", {"id": interview_id, "user_id": g.user_id}, {"status": "abandoned"})[0])


@bp.delete("/interviews/<interview_id>")
@require_auth
def delete_interview(interview_id):
    owned_interview(interview_id)
    repo.delete("interviews", {"id": interview_id, "user_id": g.user_id})
    return ok({"deleted": True})
