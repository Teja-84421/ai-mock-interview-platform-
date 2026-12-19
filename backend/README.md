# Backend

Flask REST API. See the root README for setup and `docs/API.md` for endpoints.

```powershell
python -m venv .venv; .\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
python run.py
python -m pytest -q
```
