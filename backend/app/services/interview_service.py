"""Interview completion: evaluate answers, build the report, store skill performance, refresh recommendations."""
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from flask import current_app

from ..utils.errors import AppError
from .ai import answer_evaluator, performance_analyzer
from .ai.provider import get_provider
from .recommendation_service import refresh_recommendations
from .supabase import repository as repo

log = logging.getLogger(__name__)
EVAL_FIELDS = ("overall_score", "correctness", "relevance", "depth", "clarity", "examples", "strengths",
               "weaknesses", "missing_concepts", "deduction_explanation", "improved_answer", "study_topics")


def _evaluate_pending(interview, pending, rubrics, provider):
    def work(item):
        q, a = item
        rubric = rubrics.get(q["id"], {})
        try:
            return item, answer_evaluator.evaluate_answer(
                question=q["question_text"], topic=q["topic"], role=interview["role"],
                difficulty=interview["difficulty"], expected_concepts=rubric.get("expected_concepts") or [],
                evaluation_criteria=rubric.get("evaluation_criteria") or "", answer_text=a["answer_text"],
                provider=provider), None
        except AppError as exc:
            return item, None, exc

    workers = max(1, current_app.config["EVAL_WORKERS"])
    with ThreadPoolExecutor(max_workers=workers) as pool:
        return list(pool.map(work, pending))


def complete_interview(interview: dict, user_id: str) -> dict:
    iid = interview["id"]
    questions = repo.select("interview_questions", {"interview_id": iid, "user_id": user_id}, order="position")
    answers = {a["question_id"]: a for a in repo.select("interview_answers", {"interview_id": iid, "user_id": user_id})}
    missing = [{"question_id": q["id"], "interview_id": iid, "user_id": user_id, "answer_text": ""}
               for q in questions if q["id"] not in answers]
    for row in (repo.insert("interview_answers", missing) if missing else []):
        answers[row["question_id"]] = row

    done = {e["question_id"] for e in repo.select("answer_evaluations", {"interview_id": iid, "user_id": user_id}, columns="question_id")}
    pending = [(q, answers[q["id"]]) for q in questions if q["id"] not in done]
    rubrics = {r["question_id"]: r for r in repo.select("question_rubrics", in_filters={"question_id": [q["id"] for q in questions]})}

    provider = get_provider() if any((a["answer_text"] or "").strip() for _, a in pending) else None
    first_error = None
    new_rows = []
    for (q, a), result, err in _evaluate_pending(interview, pending, rubrics, provider):
        if err:
            first_error = first_error or err
            continue
        new_rows.append({"answer_id": a["id"], "interview_id": iid, "question_id": q["id"], "user_id": user_id,
                         "topic": q["topic"], "is_blank": not (a["answer_text"] or "").strip(),
                         **{k: result[k] for k in EVAL_FIELDS}})
    if new_rows:
        repo.insert("answer_evaluations", new_rows)  # successful evaluations are kept even if others failed
    if first_error:
        raise first_error  # interview stays in progress; retrying only evaluates what is missing

    evals = repo.select("answer_evaluations", {"interview_id": iid, "user_id": user_id})
    rows = sorted(evals, key=lambda e: next(q["position"] for q in questions if q["id"] == e["question_id"]))
    stats = performance_analyzer.compute_stats(rows)
    narrative, ai_generated = performance_analyzer.build_narrative(rows, interview["role"], provider)

    report = repo.upsert("interview_reports", {
        "interview_id": iid, "user_id": user_id,
        **{k: stats[k] for k in ("overall_score", "average_answer_score", "total_questions", "answered_count",
                                  "strong_count", "weak_count", "criteria_scores", "score_distribution")},
        "summary": narrative["summary"], "strengths": narrative["strengths"], "weaknesses": narrative["weaknesses"],
        "areas_to_improve": narrative["areas_to_improve"], "study_topics": narrative["study_topics"],
        "ai_summary_generated": ai_generated}, "interview_id")[0]

    repo.delete("skill_performance", {"interview_id": iid, "user_id": user_id})
    repo.insert("skill_performance", [{"user_id": user_id, "interview_id": iid, "skill": s["skill"],
                                       "average_score": s["average_score"], "question_count": s["question_count"]}
                                      for s in stats["skills"]])
    repo.update("interviews", {"id": iid, "user_id": user_id},
                {"status": "completed", "completed_at": datetime.now(timezone.utc).isoformat()})
    try:
        refresh_recommendations(user_id)
    except AppError as exc:
        log.warning("Recommendation refresh failed after completion: %s", exc.code)
    return report
