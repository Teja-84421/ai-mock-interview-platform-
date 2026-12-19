# Testing

```powershell
# Backend (from backend/, venv active)
python -m pytest -q
# Frontend (from frontend/)
npm test
npm run build
```

Backend (pytest, 51 tests) uses an in-memory Supabase double and a scripted LLM double (`tests/fakes.py`): app startup and config, JWT/token verification, protected endpoints, validation, PDF/DOCX parsing and extraction, upload rejection (type, content, size), ownership isolation between users, interview creation, answer submission, score validation, report generation, recommendations, rate limiting, CORS, provider HTTP handling and AI failure paths.

Frontend (Vitest + React Testing Library, 33 tests): routing and auth guards, login/register forms, API error mapping and 401 handling, schemas, interview room interactions (autosave, navigation, finish flow, failures), report and dashboard rendering.

Not covered by automated tests (needs your credentials): live Supabase Auth/Storage/PostgREST calls and a real LLM. Manual checklist after configuring `.env`:
1. Register, confirm email, sign in. 2. Upload a PDF and a DOCX; review extracted data. 3. Start an interview (a real AI call). 4. Answer, finish, open the report. 5. Check Recommendations. 6. Sign in as a second user and confirm none of the first user's data is visible.
