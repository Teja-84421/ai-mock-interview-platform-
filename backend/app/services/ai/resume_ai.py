"""Optional AI-enhanced resume analysis (suggestions only)."""
from pydantic import BaseModel, Field

from .prompts import SAFETY
from .provider import complete_json, get_provider


class ResumeSuggestions(BaseModel):
    skills: list[str] = Field(default_factory=list, max_length=40)
    programming_languages: list[str] = Field(default_factory=list, max_length=20)
    projects: list[str] = Field(default_factory=list, max_length=10)
    experience: list[str] = Field(default_factory=list, max_length=10)
    notes: list[str] = Field(default_factory=list, max_length=8)


def suggest(text: str, provider=None) -> dict:
    provider = provider or get_provider()
    user = (f"<resume>\n{text[:9000]}\n</resume>\nExtract only what is explicitly stated. Return JSON: "
            '{"skills":[str],"programming_languages":[str],"projects":[str one-line each],"experience":[str one-line each],'
            '"notes":[str short observations on missing or unclear sections]}')
    system = "You analyse student resumes for interview preparation. Never invent details. " + SAFETY
    return complete_json(provider, system, user, ResumeSuggestions, temperature=0.1, max_tokens=2500).model_dump()
