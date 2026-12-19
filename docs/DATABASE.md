# Database

Scripts (run in order in the Supabase SQL editor): `supabase/01_schema.sql`, `02_rls_policies.sql`, `03_storage.sql`.
They were executed against PostgreSQL 16 with stubbed `auth`/`storage` schemas to verify syntax, constraints and RLS behaviour.

| Table | Purpose |
|---|---|
| `profiles` | One row per `auth.users` user (auto-created by trigger). |
| `resumes` | Uploaded file metadata, extracted text and structured sections. One primary per user (partial unique index). |
| `resume_skills` | Skills and languages per resume (single source of truth for skills). |
| `interviews` | Configuration and status (`not_started`, `in_progress`, `completed`, `abandoned`). |
| `interview_questions` | Generated questions, ordered by `position`. |
| `question_rubrics` | Expected concepts and criteria. Backend-only: no RLS policy, so browsers can never read them. |
| `interview_answers` | One answer per question (unique `question_id`). |
| `answer_evaluations` | Per-answer rubric scores (0-100 checks), feedback, improved answer. `topic` is a snapshot used for cross-interview aggregation. |
| `interview_reports` | One report per interview. Interview scores live only here. |
| `skill_performance` | Average score per skill per interview. |
| `recommendations` | Weak topics per user (unique `user_id, topic`) with status `active/dismissed/improved`. |

## Security model
- All tables have RLS enabled; `anon` has no access; `authenticated` can only `SELECT` own rows.
- Writes happen through Flask with the service-role key, which enforces ownership in code.
- The only direct client write is to `profiles` (columns `full_name, education, preferred_role, technical_skills`).
- The `resumes` storage bucket is private with no client policies; files are only reachable via the API.
- No secrets are stored in tables.

## Scoring
`overall = 0.40·correctness + 0.20·relevance + 0.15·depth + 0.15·clarity + 0.10·examples`, computed by the backend from validated criterion scores (0-100). Blank answers score 0 without calling the AI.
