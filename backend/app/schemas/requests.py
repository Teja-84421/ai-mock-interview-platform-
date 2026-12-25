"""Request payload models (pydantic)."""
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from ..utils.constants import DIFFICULTIES, DURATIONS, INTERVIEW_TYPES, MAX_ANSWER_CHARS, QUESTION_COUNTS, ROLES


def _clean_list(values: list[str], max_items: int, max_len: int) -> list[str]:
    seen, out = set(), []
    for v in values:
        v = " ".join(str(v).split())[:max_len]
        if v and v.lower() not in seen:
            seen.add(v.lower())
            out.append(v)
    return out[:max_items]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ProfileUpdate(Strict):
    full_name: str | None = Field(default=None, min_length=1, max_length=100)
    education: str | None = Field(default=None, max_length=300)
    preferred_role: str | None = Field(default=None, max_length=60)
    technical_skills: list[str] | None = Field(default=None, max_length=50)

    @field_validator("technical_skills")
    @classmethod
    def clean_skills(cls, v):
        return None if v is None else _clean_list(v, 50, 40)


class ResumeUpdate(Strict):
    full_name: str | None = Field(default=None, max_length=100)
    email: str | None = Field(default=None, max_length=200)
    education: list[str] | None = None
    projects: list[str] | None = None
    experience: list[str] | None = None
    certifications: list[str] | None = None
    skills: list[str] | None = None
    programming_languages: list[str] | None = None
    is_primary: bool | None = None

    @field_validator("education", "projects", "experience", "certifications")
    @classmethod
    def clean_entries(cls, v):
        return None if v is None else _clean_list(v, 15, 400)

    @field_validator("skills", "programming_languages")
    @classmethod
    def clean_skill_list(cls, v):
        return None if v is None else _clean_list(v, 60, 40)


class InterviewCreate(Strict):
    role: str
    custom_role: str | None = Field(default=None, max_length=60)
    interview_type: Literal[tuple(INTERVIEW_TYPES)]  # type: ignore[valid-type]
    difficulty: Literal[tuple(DIFFICULTIES)]  # type: ignore[valid-type]
    question_count: int
    duration_minutes: int
    topics: list[str] = Field(default_factory=list, max_length=10)
    resume_id: UUID | None = None
    answer_mode: Literal["text", "voice"] = "text"

    @field_validator("role")
    @classmethod
    def valid_role(cls, v):
        if v not in ROLES:
            raise ValueError(f"role must be one of: {', '.join(ROLES)}")
        return v

    @field_validator("topics")
    @classmethod
    def clean_topics(cls, v):
        return _clean_list(v, 10, 60)

    @model_validator(mode="after")
    def cross_checks(self):
        if self.question_count not in QUESTION_COUNTS:
            raise ValueError(f"question_count must be one of {QUESTION_COUNTS}")
        if self.duration_minutes not in DURATIONS[self.question_count]:
            raise ValueError(f"duration_minutes must be one of {DURATIONS[self.question_count]} for {self.question_count} questions")
        if self.role == "Other" and not (self.custom_role and self.custom_role.strip()):
            raise ValueError("custom_role is required when role is 'Other'")
        if self.interview_type == "subject" and not self.topics:
            raise ValueError("Select at least one topic for a subject-based interview")
        if self.interview_type == "resume" and self.resume_id is None:
            raise ValueError("resume_id is required for a resume-based interview")
        return self


class AnswerSave(Strict):
    answer_text: str = Field(max_length=MAX_ANSWER_CHARS)


class RecommendationPatch(Strict):
    status: Literal["active", "dismissed"]
