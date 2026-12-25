# API Reference

Base URL: `http://localhost:5000/api`. All endpoints except `/health` require `Authorization: Bearer <Supabase access token>`.
Success: `{"data": ..., "meta": {...}}`. Error: `{"error": {"code", "message", "details?"}}`.

| Status | Meaning |
|---|---|
| 400 | `validation_error`, `unsupported_file_type`, `invalid_file_content`, `no_text_found` |
| 401 | `unauthorized`, `session_expired` |
| 404 | `not_found` (also returned for other users' resources) |
| 409 | `conflict`, `interview_not_completed`, `report_not_available` |
| 413 | `file_too_large` |
| 429 | `rate_limited` (AI endpoints) |
| 502/503 | `ai_provider_error`, `ai_invalid_response`, `ai_not_configured`, `supabase_not_configured` |

Paginated lists accept `page` (default 1) and `page_size` (default 10, max 50) and return `meta: {page, page_size, total, total_pages}`.
Endpoints marked **AI** are rate limited per user (`AI_RATE_LIMIT_COUNT` per `AI_RATE_LIMIT_WINDOW_SECONDS`).

## Health and session
- `GET /health` – status plus whether Supabase and AI are configured.
- `GET /auth/me` – verifies the token, returns `{id, email, profile}`.

## Profile
- `GET /profile` – profile with `primary_resume`.
- `PUT /profile` – body: any of `full_name, education, preferred_role, technical_skills[]`. Other fields (e.g. `id`, `email`) are rejected.

## Resumes
- `GET /resumes`, `GET /resumes/{id}`
- `POST /resumes` – multipart field `file` (PDF/DOCX, max `MAX_RESUME_MB`). Returns extracted details (201).
- `PUT /resumes/{id}` – edit extracted fields: `full_name, email, education[], projects[], experience[], certifications[], skills[], programming_languages[], is_primary`.
- `POST /resumes/{id}/replace` – multipart `file`.
- `GET /resumes/{id}/file` – streams the private file (never a public URL).
- `DELETE /resumes/{id}`
- `POST /resumes/{id}/analyze` **AI** – returns suggestions only; nothing is saved.

## Interviews
- `POST /interviews` **AI** – body: `role, custom_role?, interview_type, difficulty, question_count (5|10|15|20), duration_minutes, topics[], resume_id?, answer_mode:"text"|"voice"` (voice uses browser speech-to-text; the transcript is saved and scored like a typed answer). Generates and stores questions; returns the interview with `questions` (no expected answers).
- `GET /interviews?q=&status=&interview_type=&difficulty=&page=` – history, each item includes `overall_score` when completed.
- `GET /interviews/{id}` – interview, questions, saved `answers` map.
- `POST /interviews/{id}/start` · `POST /interviews/{id}/abandon` · `DELETE /interviews/{id}`
- `GET /interviews/{id}/questions`
- `PUT /interviews/{id}/questions/{qid}/answer` – `{answer_text}` (≤ 6000 chars). Only while the interview is not completed/abandoned.
- `POST /interviews/{id}/complete` **AI** – evaluates every unevaluated answer, writes the report, skill performance and recommendations. Safe to retry after a failure; only missing evaluations are redone.
- `GET /interviews/{id}/evaluations` – after completion only.

## Reports
- `GET /dashboard` – totals, average/highest score, recent interviews, score trend, strongest/weakest skills, recommendations.
- `GET /reports` – paginated reports with interview metadata.
- `GET /reports/{interview_id}` – report, skill scores, per-question answers, evaluations and expected concepts (revealed only after completion), disclaimer.
- `GET /reports/compare?a={id}&b={id}`

## Recommendations
- `GET /recommendations`
- `POST /recommendations/refresh` **AI**
- `PATCH /recommendations/{id}` – `{status: "active"|"dismissed"}`
- `POST /recommendations/{id}/practice` **AI** – generates follow-up practice questions.
