"""AI interview question generation with validation and de-duplication."""
import difflib
import re

from pydantic import BaseModel, Field, field_validator

from ...utils.errors import AIResponseError
from ...utils.topics import normalize_topic
from .prompts import SAFETY
from .provider import complete_json, get_provider


class GeneratedQuestion(BaseModel):
    question: str = Field(min_length=10, max_length=700)
    topic: str = Field(min_length=1, max_length=60)
    category: str = "technical"
    expected_concepts: list[str] = Field(min_length=1, max_length=12)
    evaluation_criteria: str = Field(default="", max_length=800)

    @field_validator("category")
    @classmethod
    def category_ok(cls, v):
        v = v.strip().lower()
        return v if v in {"technical", "hr", "behavioral", "resume", "subject"} else "technical"

    @field_validator("expected_concepts")
    @classmethod
    def concepts_clean(cls, v):
        return [c.strip()[:200] for c in v if isinstance(c, str) and c.strip()] or ["(none provided)"]


class QuestionSet(BaseModel):
    questions: list[GeneratedQuestion]


SYSTEM = ("You are a senior interviewer creating realistic mock-interview questions for students. "
          "Questions must be specific, answerable in text, and appropriate for the difficulty. " + SAFETY)

TYPE_GUIDE = {
    "technical": "All questions are technical (concepts, problem-solving, trade-offs). category='technical'.",
    "hr": "All questions are HR/behavioural (motivation, teamwork, conflict, strengths). category='hr', topic='Behavioral'.",
    "mixed": "About 60% technical (category='technical') and 40% HR/behavioural (category='hr', topic='Behavioral').",
    "resume": "Base questions on the candidate's own projects, skills and experience in <resume>. category='resume'.",
    "subject": "Focus only on the selected subjects/technologies. category='subject'.",
}


def _norm(text: str) -> str:
    return re.sub(r"[^a-z0-9 ]", "", text.lower()).strip()


def is_duplicate(text: str, existing: list[str]) -> bool:
    n = _norm(text)
    return any(n == e or difflib.SequenceMatcher(None, n, e).ratio() > 0.82 for e in existing)


def _build_prompt(role, interview_type, difficulty, count, topics, resume_ctx, weak_topics, avoid):
    parts = [f"Role: {role}", f"Interview type: {interview_type}. {TYPE_GUIDE[interview_type]}",
             f"Difficulty: {difficulty}", f"Generate exactly {count} questions."]
    if topics:
        parts.append(f"Selected subjects: {', '.join(topics)}")
    if resume_ctx:
        parts.append(f"<resume>\n{resume_ctx}\n</resume>")
    if weak_topics:
        parts.append("The candidate previously struggled with: " + ", ".join(weak_topics)
                     + ". Include some questions on these where relevant to the role.")
    if avoid:
        parts.append("Do NOT repeat or rephrase these existing questions:\n- " + "\n- ".join(avoid))
    parts.append('Return JSON: {"questions":[{"question":str,"topic":str (short subject name such as Python, DBMS, '
                 'Operating Systems, Data Structures, Behavioral),"category":str,"expected_concepts":[str,...3-6 key points '
                 'a good answer covers],"evaluation_criteria":str (one or two sentences)}]}')
    return "\n".join(parts)


def generate_questions(*, role, interview_type, difficulty, count, topics=None, resume_context="",
                       weak_topics=None, provider=None) -> list[GeneratedQuestion]:
    provider = provider or get_provider()
    collected: list[GeneratedQuestion] = []
    seen: list[str] = []
    for _ in range(3):
        need = count - len(collected)
        if need <= 0:
            break
        prompt = _build_prompt(role, interview_type, difficulty, need, topics or [], resume_context,
                               weak_topics or [], [q.question for q in collected])
        result = complete_json(provider, SYSTEM, prompt, QuestionSet, temperature=0.7, max_tokens=6000)
        for q in result.questions:
            if len(collected) >= count:
                break
            if is_duplicate(q.question, seen):
                continue
            q.topic = normalize_topic(q.topic)
            collected.append(q)
            seen.append(_norm(q.question))
    if len(collected) < count:
        raise AIResponseError(f"The AI produced only {len(collected)} usable questions out of {count}. Please try again.")
    return collected
