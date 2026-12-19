# Architecture

```
React (Vite, TS) ── Supabase Auth (sign-in, session) ──┐
      │ Bearer access token                             │
      ▼                                                 ▼
Flask REST API ── verifies token ──► Supabase Auth (get_user) or local HS256 JWT check
      │
      ├── repository layer ──► Supabase PostgreSQL / Storage (service role, user_id filters on every query)
      └── AI provider interface ──► OpenAI-compatible HTTP API or Anthropic Messages API
```

Backend layout (`backend/app`): `routes/` (HTTP), `services/ai/` (provider, question generation, evaluation, analysis, recommendations),
`services/resume/` (parser, extractor), `services/supabase/` (client, repository), `services/interview_service.py` (completion workflow),
`middleware/` (auth, errors), `schemas/` (pydantic request models), `utils/`.

Key decisions
- **Ownership**: the user id comes only from the verified token; every query filters by `user_id`; foreign resources return 404.
- **Provider independence**: `LLMProvider.complete()` is the only vendor-specific seam. Add providers in `provider.py`.
- **AI output is untrusted**: JSON is parsed, validated with pydantic, retried once, and rejected with 502 if still invalid. Scores outside 0-100 are rejected. Resume text and answers are delimited as data in prompts.
- **No fake AI**: missing configuration returns 503 `ai_not_configured`. Mock AI exists only in `backend/tests`.
- **Recoverable completion**: evaluations are stored as they succeed; a failed completion leaves the interview `in_progress` and a retry evaluates only what is missing.
- **Recommendations** are computed deterministically from `skill_performance` and recurring `missing_concepts`; the AI only adds study sub-topics and practice questions (with a deterministic fallback).
- **Rate limiting** is in-memory per process; use a shared store (e.g. Redis) when running multiple instances.
- **Future-ready**: `answer_mode` column (voice reserved), provider interface, rubric table, report table are ready for voice, adaptive difficulty, coding questions and PDF export.
