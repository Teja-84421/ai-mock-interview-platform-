"""Deterministic statistics for reports plus an optional AI narrative summary."""
import logging
from collections import Counter, defaultdict

from pydantic import BaseModel, Field

from ...utils.constants import STRONG_THRESHOLD, WEAK_THRESHOLD, WEIGHTS
from ...utils.errors import AppError
from .prompts import SAFETY
from .provider import complete_json, get_provider

log = logging.getLogger(__name__)
BUCKETS = [(0, 20), (20, 40), (40, 60), (60, 80), (80, 100)]


def _avg(values):
    values = list(values)
    return round(sum(values) / len(values), 2) if values else 0.0


def compute_stats(rows: list[dict]) -> dict:
    """rows: [{topic, overall_score, correctness.., is_blank}] one per question."""
    scores = [float(r["overall_score"]) for r in rows]
    answered = [r for r in rows if not r.get("is_blank")]
    dist = []
    for lo, hi in BUCKETS:
        n = sum(1 for s in scores if (lo <= s < hi) or (hi == 100 and s == 100))
        dist.append({"range": f"{lo}-{hi}", "count": n})
    by_topic = defaultdict(list)
    for r in rows:
        by_topic[r["topic"]].append(float(r["overall_score"]))
    return {
        "overall_score": _avg(scores),
        "average_answer_score": _avg(float(r["overall_score"]) for r in answered),
        "total_questions": len(rows),
        "answered_count": len(answered),
        "strong_count": sum(1 for s in scores if s >= STRONG_THRESHOLD),
        "weak_count": sum(1 for s in scores if s < WEAK_THRESHOLD),
        "criteria_scores": {k: _avg(float(r[k]) for r in answered) for k in WEIGHTS},
        "score_distribution": dist,
        "skills": [{"skill": t, "average_score": _avg(v), "question_count": len(v)} for t, v in sorted(by_topic.items())],
    }


def top_items(lists: list[list[str]], n: int = 6) -> list[str]:
    counter, label = Counter(), {}
    for items in lists:
        for item in items:
            key = item.strip().lower()
            if key:
                counter[key] += 1
                label.setdefault(key, item.strip())
    return [label[k] for k, _ in counter.most_common(n)]


class Narrative(BaseModel):
    summary: str = Field(max_length=2500)
    strengths: list[str] = Field(default_factory=list, max_length=8)
    weaknesses: list[str] = Field(default_factory=list, max_length=8)
    areas_to_improve: list[str] = Field(default_factory=list, max_length=8)
    study_topics: list[str] = Field(default_factory=list, max_length=10)


def build_narrative(rows: list[dict], role: str, provider=None) -> tuple[dict, bool]:
    """Return (narrative_dict, ai_generated). Falls back to aggregated evaluation feedback if the AI is unavailable."""
    fallback = {"summary": "", "strengths": top_items([r["strengths"] for r in rows]),
                "weaknesses": top_items([r["weaknesses"] for r in rows]),
                "areas_to_improve": top_items([r["missing_concepts"] for r in rows]),
                "study_topics": top_items([r["study_topics"] for r in rows], 8)}
    try:
        provider = provider or get_provider()
        digest = "\n".join(
            f"- [{r['topic']}] score {r['overall_score']}; strengths: {'; '.join(r['strengths'][:2])}; "
            f"weaknesses: {'; '.join(r['weaknesses'][:2])}; missing: {'; '.join(r['missing_concepts'][:3])}"
            for r in rows)
        user = (f"Role: {role}\nPer-question evaluation digest:\n<data>\n{digest[:9000]}\n</data>\n"
                'Write an honest overall assessment. Return JSON: {"summary":str (3-5 sentences),"strengths":[str],'
                '"weaknesses":[str],"areas_to_improve":[str],"study_topics":[str]}. Base it only on the digest.')
        system = "You are a career coach summarising a student's mock-interview performance. " + SAFETY
        n = complete_json(provider, system, user, Narrative, temperature=0.3, max_tokens=1800)
        return n.model_dump(), True
    except AppError as exc:
        log.warning("Report narrative fell back to aggregated feedback: %s", exc.code)
        return fallback, False
