"""Rubric-based answer evaluation. Overall score is computed by the backend from validated criteria scores."""
from pydantic import BaseModel, Field, field_validator

from ...utils.constants import WEIGHTS
from .prompts import SAFETY
from .provider import complete_json, get_provider

CRITERIA = list(WEIGHTS)


class AIEvaluation(BaseModel):
    correctness: float = Field(ge=0, le=100)
    relevance: float = Field(ge=0, le=100)
    depth: float = Field(ge=0, le=100)
    clarity: float = Field(ge=0, le=100)
    examples: float = Field(ge=0, le=100)
    strengths: list[str] = Field(default_factory=list, max_length=10)
    weaknesses: list[str] = Field(default_factory=list, max_length=10)
    missing_concepts: list[str] = Field(default_factory=list, max_length=12)
    deduction_explanation: str = Field(default="", max_length=2000)
    improved_answer: str = Field(default="", max_length=4000)
    study_topics: list[str] = Field(default_factory=list, max_length=8)

    @field_validator("strengths", "weaknesses", "missing_concepts", "study_topics", mode="before")
    @classmethod
    def clean_strings(cls, v):
        if isinstance(v, str):
            v = [v]
        return [str(x).strip()[:300] for x in (v or []) if str(x).strip()]


def compute_overall(scores: dict) -> float:
    total = sum(float(scores[k]) * w for k, w in WEIGHTS.items())
    return round(max(0.0, min(100.0, total)), 2)


def blank_evaluation(reason: str = "No answer was submitted for this question.") -> dict:
    return {**{k: 0.0 for k in CRITERIA}, "overall_score": 0.0, "strengths": [], "weaknesses": [reason],
            "missing_concepts": [], "deduction_explanation": reason, "improved_answer": "", "study_topics": []}


SYSTEM = (
    "You are a fair, evidence-based technical interviewer grading a student's answer. Score each criterion 0-100:\n"
    "- correctness (weight 40%): technical accuracy. Give partial credit; accept correct alternative explanations; "
    "do not require wording from the expected concepts.\n"
    "- relevance (20%): does it address the question asked. Irrelevant content earns nothing.\n"
    "- depth (15%): understanding beyond surface definitions.\n"
    "- clarity (15%): organisation and ease of understanding.\n"
    "- examples (10%): practical examples/applications where appropriate (if examples are not appropriate, score by "
    "how well the answer is grounded in practice).\n"
    "The answer may have been dictated by speech recognition: do not penalise punctuation, capitalisation or obvious transcription slips.\n"
    "Do not invent mistakes. Every weakness must be supported by something in the answer or by a concept it omitted. "
    "Explain the deductions. Provide an improved answer a strong candidate could give, and topics to study. " + SAFETY)


def evaluate_answer(*, question, topic, role, difficulty, expected_concepts, evaluation_criteria,
                    answer_text, provider=None) -> dict:
    if not (answer_text or "").strip():
        return blank_evaluation()
    provider = provider or get_provider()
    user = (f"Role: {role}\nDifficulty: {difficulty}\nTopic: {topic}\nQuestion: {question}\n"
            f"Expected concepts (reference only, not exact wording): {'; '.join(expected_concepts)}\n"
            f"Evaluation notes: {evaluation_criteria or 'n/a'}\n<answer>\n{answer_text}\n</answer>\n"
            'Return JSON: {"correctness":0-100,"relevance":0-100,"depth":0-100,"clarity":0-100,"examples":0-100,'
            '"strengths":[str],"weaknesses":[str],"missing_concepts":[str],"deduction_explanation":str,'
            '"improved_answer":str,"study_topics":[str]}')
    ev = complete_json(provider, SYSTEM, user, AIEvaluation, temperature=0.1, max_tokens=2500)
    data = ev.model_dump()
    data["overall_score"] = compute_overall(data)
    return data
