"""Weak-topic identification from stored performance, with optional AI enrichment."""
import logging
import math
from collections import Counter, defaultdict

from pydantic import BaseModel, Field

from ...utils.constants import WEAK_TOPIC_THRESHOLD
from ...utils.errors import AppError
from .prompts import SAFETY
from .provider import complete_json, get_provider

log = logging.getLogger(__name__)
IMPROVED_THRESHOLD = 70.0


def compute_weak_topics(skill_rows: list[dict], eval_rows: list[dict], limit: int = 8) -> list[dict]:
    """skill_rows: skill_performance rows (any order, include created_at).
    eval_rows: answer_evaluations rows with topic + missing_concepts."""
    by_topic = defaultdict(list)
    for r in sorted(skill_rows, key=lambda x: x.get("created_at") or ""):
        by_topic[r["skill"]].append(r)
    missing = defaultdict(Counter)
    for e in eval_rows:
        for c in e.get("missing_concepts") or []:
            missing[e["topic"]][c.strip()] += 1

    out = []
    for topic, rows in by_topic.items():
        total_q = sum(r["question_count"] for r in rows)
        avg = sum(float(r["average_score"]) * r["question_count"] for r in rows) / total_q
        latest = float(rows[-1]["average_score"])
        earlier = [float(r["average_score"]) for r in rows[:-1]]
        improved = bool(earlier) and latest >= IMPROVED_THRESHOLD and (sum(earlier) / len(earlier)) < WEAK_TOPIC_THRESHOLD
        if avg >= WEAK_TOPIC_THRESHOLD and not improved:
            continue
        recurring = [c for c, n in missing[topic].most_common(8)]
        repeated = sum(1 for n in missing[topic].values() if n > 1)
        priority_score = (100 - avg) + 5 * min(repeated, 5) + 3 * min(len(rows), 5)
        trend = round(latest - sum(earlier) / len(earlier), 1) if earlier else None
        out.append({
            "topic": topic, "average_score": round(avg, 1), "interviews": len(rows), "trend": trend,
            "status": "improved" if improved else "active", "missing_concepts": recurring,
            "priority_score": priority_score,
            "reason": (f"Average {avg:.0f}/100 across {len(rows)} interview(s)"
                       + (f"; {repeated} concept(s) missed repeatedly" if repeated else "")
                       + (f"; latest {latest:.0f}" if earlier else "") + "."),
        })
    out.sort(key=lambda x: (x["status"] == "improved", -x["priority_score"]))
    for i, item in enumerate(out[:limit], start=1):
        item["priority"] = i
    return out[:limit]


class TopicPlan(BaseModel):
    topic: str
    subtopics: list[str] = Field(default_factory=list, max_length=10)


class PlanSet(BaseModel):
    topics: list[TopicPlan]


class PracticeSet(BaseModel):
    questions: list[str] = Field(min_length=1, max_length=8)


def enrich_with_subtopics(weak: list[dict], provider=None) -> dict[str, list[str]]:
    """Return {topic: ordered subtopics to study}. Falls back to recurring missing concepts when AI is unavailable."""
    fallback = {w["topic"]: w["missing_concepts"][:6] for w in weak}
    if not weak:
        return fallback
    try:
        provider = provider or get_provider()
        digest = "\n".join(f"- {w['topic']} (avg {w['average_score']}); missed: {', '.join(w['missing_concepts'][:6])}" for w in weak)
        user = (f"<data>\n{digest}\n</data>\nFor each topic list 3-6 specific subtopics to study, ordered from "
                'foundational to advanced (e.g. DBMS normalization -> functional dependencies, 1NF, 2NF, 3NF, BCNF). '
                'Return JSON: {"topics":[{"topic":str,"subtopics":[str]}]}. Use the exact topic names given.')
        system = "You are a computer-science tutor creating a study plan. " + SAFETY
        plan = complete_json(provider, system, user, PlanSet, temperature=0.2, max_tokens=2000)
        result = {p.topic: [s.strip()[:120] for s in p.subtopics if s.strip()] for p in plan.topics}
        return {t: result.get(t) or fallback[t] for t in fallback}
    except AppError as exc:
        log.warning("Subtopic enrichment skipped: %s", exc.code)
        return fallback


def generate_practice_questions(topic: str, subtopics: list[str], missing: list[str], provider=None) -> list[str]:
    provider = provider or get_provider()
    focus = ", ".join((missing + subtopics)[:8]) or topic
    user = (f"Topic: {topic}\nWeak concepts: <data>{focus}</data>\nWrite 5 follow-up practice interview questions "
            'that target these concepts, easiest first. Return JSON: {"questions":[str]}')
    system = "You are an interviewer writing targeted practice questions. " + SAFETY
    return [q.strip() for q in complete_json(provider, system, user, PracticeSet, temperature=0.6).questions if q.strip()]
