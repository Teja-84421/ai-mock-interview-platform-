# AI-Powered Mock Interview & Performance Analysis Platform

Students upload a resume, choose a role, take an AI-generated text interview, and receive a rubric-scored report with skill charts, weak-topic detection and study recommendations.

## Features
Supabase authentication (register, login, logout, password reset, protected routes) · dashboard from real data · resume upload (PDF/DOCX), parsing, editable extraction · interview configuration (role, type, difficulty, 5-20 questions, topics) · AI question generation (validated, de-duplicated, resume-aware) · interview room with autosave, resume-later and voice answers (questions read aloud, speech-to-text dictation) · AI evaluation with a weighted rubric (40/20/15/15/10) · reports with bar, radar, line and distribution charts · weak-topic recommendations and practice questions · history with search, filters, pagination and comparison · profile management.

## Stack
React + TypeScript + Vite + Tailwind CSS, React Router, Axios, React Hook Form + Zod, Recharts, Lucide · Flask + Flask-CORS, Pydantic · Supabase (PostgreSQL, Auth, Storage) · PyMuPDF, python-docx · pytest, Vitest + React Testing Library.

## Structure
```
ai-mock-interview-platform/
├── backend/    Flask API (app/, tests/, requirements*.txt, .env.example, run.py)
├── frontend/   React app (src/, .env.example, vite.config.ts)
├── supabase/   01_schema.sql, 02_rls_policies.sql, 03_storage.sql
└── docs/       API.md, DATABASE.md, ARCHITECTURE.md, TESTING.md
```

## Setup (Windows PowerShell)

### 1. Supabase
1. Create a project at supabase.com.
2. SQL Editor: run `supabase/01_schema.sql`, then `02_rls_policies.sql`, then `03_storage.sql` (creates the private `resumes` bucket).
3. Project Settings → API: copy the Project URL, `anon` key and `service_role` key.
4. Authentication → URL Configuration: set Site URL `http://localhost:5173` and add `http://localhost:5173/reset-password` to Redirect URLs. For quick local testing you may disable "Confirm email".

### 2. AI provider
Any OpenAI-compatible endpoint (OpenAI, Groq, OpenRouter, Gemini's OpenAI-compatible URL, local servers) or Anthropic. Set `AI_API_KEY`, `AI_MODEL`, and for OpenAI-compatible services `AI_BASE_URL`. For Gemini also set `AI_REASONING_EFFORT=low` (much faster responses). Optional tuning: `AI_TIMEOUT_SECONDS` (default 60), `AI_MAX_RETRIES` (default 2), `EVAL_WORKERS` (default 6). Use `AI_PROVIDER=anthropic` for Anthropic.

### 3. Backend
```powershell
cd ai-mock-interview-platform\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env      # then fill in the values
python run.py                    # http://127.0.0.1:5000/api/health
```
If script execution is blocked: `Set-ExecutionPolicy -Scope Process Bypass`.

### 4. Frontend
```powershell
cd ..\frontend
npm install
Copy-Item .env.example .env      # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_BASE_URL
npm run dev                      # http://localhost:5173
```

### 5. Tests
```powershell
cd backend; python -m pytest -q
cd ..\frontend; npm test; npm run build
```

## Deployment
Not yet deployed; the steps below are instructions only.
- **Supabase**: use the same project or a new one; run the three SQL scripts; add your production URL to Auth redirect URLs.
- **Backend (Render)**: New Web Service from the repo, root `backend`, build `pip install -r requirements.txt`, start `gunicorn run:app --timeout 180`. Add every variable from `backend/.env.example`; set `FLASK_ENV=production`, a random `SECRET_KEY`, and `FRONTEND_URL=https://<your-vercel-domain>` (comma-separate multiple origins). AI evaluation of long interviews can take a minute, so keep the long timeout.
- **Frontend (Vercel)**: root `frontend`, framework Vite, build `npm run build`, output `dist`. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL=https://<render-service>.onrender.com/api`. Add a rewrite of all paths to `/index.html` for client-side routing (`vercel.json` is included).

## Known limitations
- Live Supabase and LLM integrations are implemented but were not exercised here (no credentials); automated tests use doubles.
- Resume extraction is rule-based and may miss details; students review it, and an optional AI review gives suggestions. Scanned/image-only PDFs and legacy `.doc` files are not supported.
- Rate limiting is per process (in-memory). The interview duration is a guide and is not enforced server-side.
- AI evaluations are estimates and can be wrong; the UI says so.
- Voice mode uses the browser's built-in speech recognition (Chrome, Edge and Safari; not Firefox). Chrome sends audio to its own speech service for transcription; this app stores only the resulting text.
- The light/dark theme choice is stored in the browser (localStorage) and follows the system setting on first visit.

## Future enhancements
Server-side speech processing, AI follow-up questions, adaptive difficulty, coding questions with a sandboxed runner, PDF report export.
