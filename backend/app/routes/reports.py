from collections import defaultdict

from flask import Blueprint, g, request

from ..middleware.authentication import require_auth
from ..services.supabase import repository as repo
from ..utils.constants import DISCLAIMER
from ..utils.errors import Conflict, ValidationFailed
from ..utils.pagination import page_meta, parse_pagination
from ..utils.responses import ok

bp = Blueprint("reports", __name__)
META_COLS = "id,title,role,interview_type,difficulty,question_count,status,created_at,completed_at"


def _skill_averages(rows: list[dict]) -> list[dict]:
    acc = defaultdict(lambda: [0.0, 0])
    for r in rows:
        acc[r["skill"]][0] += float(r["average_score"]) * r["question_count"]
        acc[r["skill"]][1] += r["question_count"]
    return sorted(({"skill": s, "average_score": round(t / n, 1), "question_count": n} for s, (t, n) in acc.items()),
                  key=lambda x: -x["average_score"])


@bp.get("/dashboard")
@require_auth
def dashboard():
    reports = repo.select("interview_reports", {"user_id": g.user_id}, columns="interview_id,overall_score,created_at",
                          order="created_at", desc=True)
    scores = [float(r["overall_score"]) for r in reports]
    meta = {}
    latest_ids = [r["interview_id"] for r in reports[:10]]
    if latest_ids:
        meta = {m["id"]: m for m in repo.select("interviews", {"user_id": g.user_id}, columns=META_COLS,
                                                in_filters={"id": latest_ids})}
    recent = [{**meta[r["interview_id"]], "overall_score": r["overall_score"]} for r in reports[:5] if r["interview_id"] in meta]
    trend = [{"interview_id": r["interview_id"], "date": r["created_at"], "score": float(r["overall_score"]),
              "title": meta.get(r["interview_id"], {}).get("title", "Interview")} for r in reversed(reports[:10])]
    skills = _skill_averages(repo.select("skill_performance", {"user_id": g.user_id}))
    recs = repo.select("recommendations", {"user_id": g.user_id, "status": "active"}, order="priority", limit=3)
    in_progress = repo.select("interviews", {"user_id": g.user_id, "status": "in_progress"}, columns=META_COLS,
                              order="created_at", desc=True, limit=3)
    return ok({
        "total_completed": len(reports),
        "average_score": round(sum(scores) / len(scores), 1) if scores else None,
        "highest_score": max(scores) if scores else None,
        "recent_interviews": recent, "recent_scores": trend,
        "strongest_skills": [s for s in skills if s["average_score"] >= 60][:3],
        "weakest_skills": sorted(skills, key=lambda x: x["average_score"])[:3] if skills else [],
        "recommendations": recs, "in_progress": in_progress,
    })


@bp.get("/reports")
@require_auth
def list_reports():
    page, size = parse_pagination(request.args)
    reports, total = repo.select("interview_reports", {"user_id": g.user_id}, order="created_at", desc=True,
                                 limit=size, offset=(page - 1) * size, count=True)
    meta = {m["id"]: m for m in repo.select("interviews", {"user_id": g.user_id}, columns=META_COLS,
                                            in_filters={"id": [r["interview_id"] for r in reports]})} if reports else {}
    items = [{**r, "interview": meta.get(r["interview_id"])} for r in reports]
    return ok(items, meta=page_meta(page, size, total))


def _full_report(interview_id: str) -> dict:
    interview = repo.require_one("interviews", {"id": interview_id, "user_id": g.user_id}, columns=META_COLS, what="Interview")
    report = repo.get_one("interview_reports", {"interview_id": interview_id, "user_id": g.user_id})
    if report is None:
        raise Conflict("No report exists yet. Complete the interview first.", code="report_not_available")
    skills = repo.select("skill_performance", {"interview_id": interview_id, "user_id": g.user_id}, order="skill")
    questions = repo.select("interview_questions", {"interview_id": interview_id, "user_id": g.user_id}, order="position")
    answers = {a["question_id"]: a for a in repo.select("interview_answers", {"interview_id": interview_id, "user_id": g.user_id})}
    evals = {e["question_id"]: e for e in repo.select("answer_evaluations", {"interview_id": interview_id, "user_id": g.user_id})}
    rubrics = {r["question_id"]: r for r in repo.select(
        "question_rubrics", in_filters={"question_id": [q["id"] for q in questions]})} if questions else {}
    detail = []
    for q in questions:  # expected concepts are revealed only here, after completion
        detail.append({"position": q["position"], "question_id": q["id"], "question_text": q["question_text"],
                       "topic": q["topic"], "answer_text": (answers.get(q["id"]) or {}).get("answer_text", ""),
                       "expected_concepts": (rubrics.get(q["id"]) or {}).get("expected_concepts", []),
                       "evaluation": evals.get(q["id"])})
    return {"interview": interview, "report": report,
            "skills": [{k: s[k] for k in ("skill", "average_score", "question_count")} for s in skills],
            "questions": detail, "disclaimer": DISCLAIMER}


@bp.get("/reports/compare")
@require_auth
def compare_reports():
    a, b = request.args.get("a"), request.args.get("b")
    if not a or not b or a == b:
        raise ValidationFailed("Provide two different interview ids as 'a' and 'b'.")
    ra, rb = _full_report(a), _full_report(b)
    skills_a = {s["skill"]: s["average_score"] for s in ra["skills"]}
    skills_b = {s["skill"]: s["average_score"] for s in rb["skills"]}
    diff = [{"skill": s, "a": skills_a.get(s), "b": skills_b.get(s),
             "delta": round(skills_b[s] - skills_a[s], 1) if s in skills_a and s in skills_b else None}
            for s in sorted(set(skills_a) | set(skills_b))]
    brief = lambda x: {"interview": x["interview"], "report": {k: x["report"][k] for k in (  # noqa: E731
        "overall_score", "average_answer_score", "answered_count", "strong_count", "weak_count", "criteria_scores")}}
    return ok({"a": brief(ra), "b": brief(rb), "skill_comparison": diff,
               "overall_delta": round(float(rb["report"]["overall_score"]) - float(ra["report"]["overall_score"]), 1)})


@bp.get("/reports/<interview_id>")
@require_auth
def get_report(interview_id):
    return ok(_full_report(interview_id))
