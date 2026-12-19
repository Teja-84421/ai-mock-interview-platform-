"""Persists weak-topic recommendations computed from stored interview results."""
from .ai import recommendation_engine as engine
from .supabase import repository as repo


def refresh_recommendations(user_id: str) -> list[dict]:
    skill_rows = repo.select("skill_performance", {"user_id": user_id})
    eval_rows = repo.select("answer_evaluations", {"user_id": user_id, "is_blank": False},
                            columns="topic,missing_concepts,created_at", order="created_at", desc=True, limit=300)
    weak = engine.compute_weak_topics(skill_rows, eval_rows)
    existing = {r["topic"]: r for r in repo.select("recommendations", {"user_id": user_id})}
    subtopics = engine.enrich_with_subtopics([w for w in weak if w["status"] == "active"])

    rows = []
    for w in weak:
        prev = existing.get(w["topic"])
        status = "improved" if w["status"] == "improved" else ("dismissed" if prev and prev["status"] == "dismissed" else "active")
        rows.append({"user_id": user_id, "topic": w["topic"], "priority": w["priority"], "reason": w["reason"],
                     "missing_concepts": w["missing_concepts"], "status": status,
                     "average_score": w["average_score"],
                     "subtopics": subtopics.get(w["topic"]) or (prev or {}).get("subtopics") or []})
    if rows:
        repo.upsert("recommendations", rows, "user_id,topic")
    weak_topics = {w["topic"] for w in weak}
    for topic, prev in existing.items():  # topics that are no longer weak count as improved
        if topic not in weak_topics and prev["status"] == "active":
            repo.update("recommendations", {"id": prev["id"], "user_id": user_id}, {"status": "improved"})
    return repo.select("recommendations", {"user_id": user_id}, order="priority")
