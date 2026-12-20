"""AI interview question generation with validation and de-duplication."""
import difflib
import re
from concurrent.futures import ThreadPoolExecutor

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


def _build_prompt(role, interview_type, difficulty, count, topics, resume_ctx, weak_topics, avoid, part=None):
    parts = [f"Role: {role}", f"Interview type: {interview_type}. {TYPE_GUIDE[interview_type]}",
             f"Difficulty: {difficulty}", f"Generate exactly {count} questions."]
    if topics:
        parts.append(f"Selected subjects: {', '.join(topics)}")
    if resume_ctx:
        parts.append(f"<resume>\n{resume_ctx}\n</resume>")
    if weak_topics:
        parts.append("The candidate previously struggled with: " + ", ".join(weak_topics)
                     + ". Include some questions on these where relevant to the role.")
    if part:
        parts.append(f"This is part {part[0]} of {part[1]} of one longer interview. Other parts are written in parallel, "
                     "so pick distinct subtopics that are specific to this part number.")
    if avoid:
        parts.append("Do NOT repeat or rephrase these existing questions:\n- " + "\n- ".join(avoid))
    parts.append('Return JSON: {"questions":[{"question":str,"topic":str (short subject name such as Python, DBMS, '
                 'Operating Systems, Data Structures, Behavioral),"category":str,"expected_concepts":[str,...3-4 key points '
                 'a good answer covers, each under 12 words],"evaluation_criteria":str (one short sentence)}]}')
    return "\n".join(parts)


BATCH_SIZE = 5


def _batches(count: int) -> list[int]:
    full, rest = divmod(count, BATCH_SIZE)
    return [BATCH_SIZE] * full + ([rest] if rest else [])


def generate_questions(*, role, interview_type, difficulty, count, topics=None, resume_context="",
                       weak_topics=None, provider=None, workers=2) -> list[GeneratedQuestion]:
    """Generate questions in parallel batches of 5 (much faster than one large request), then
    de-duplicate and top up sequentially if anything was dropped."""
    provider = provider or get_provider()
    sizes = _batches(count)

    def run(args):
        idx, size = args
        part = (idx + 1, len(sizes)) if len(sizes) > 1 else None
        prompt = _build_prompt(role, interview_type, difficulty, size, topics or [], resume_context,
                               weak_topics or [], [], part)
        return complete_json(provider, SYSTEM, prompt, QuestionSet, temperature=0.7, max_tokens=3500).questions

    if len(sizes) == 1:
        results = [run((0, sizes[0]))]
    else:
        with ThreadPoolExecutor(max_workers=max(1, min(len(sizes), workers))) as pool:
            results = list(pool.map(run, enumerate(sizes)))

    collected: list[GeneratedQuestion] = []
    seen: list[str] = []

    def add(questions):
        for q in questions:
            if len(collected) >= count:
                return
            if is_duplicate(q.question, seen):
                continue
            q.topic = normalize_topic(q.topic)
            collected.append(q)
            seen.append(_norm(q.question))

    for batch in results:
        add(batch)
    for _ in range(2):  # top up if duplicates or short batches left a gap
        need = count - len(collected)
        if need <= 0:
            break
        prompt = _build_prompt(role, interview_type, difficulty, need, topics or [], resume_context,
                               weak_topics or [], [q.question for q in collected])
        add(complete_json(provider, SYSTEM, prompt, QuestionSet, temperature=0.7, max_tokens=3500).questions)
    if len(collected) < count:
        raise AIResponseError(f"The AI produced only {len(collected)} usable questions out of {count}. Please try again.")
    return collected
