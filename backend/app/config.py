"""Application configuration loaded from environment variables."""
import os

from dotenv import load_dotenv


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _bool(name: str, default: bool) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def load_config() -> dict:
    load_dotenv()
    max_mb = _int("MAX_RESUME_MB", 5)
    return {
        "ENV_NAME": os.environ.get("FLASK_ENV", "production"),
        "SECRET_KEY": os.environ.get("SECRET_KEY", ""),
        "FRONTEND_URLS": [u.strip() for u in os.environ.get("FRONTEND_URL", "http://localhost:5173").split(",") if u.strip()],
        "SUPABASE_URL": os.environ.get("SUPABASE_URL", ""),
        "SUPABASE_ANON_KEY": os.environ.get("SUPABASE_ANON_KEY", ""),
        "SUPABASE_SERVICE_ROLE_KEY": os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""),
        "SUPABASE_JWT_SECRET": os.environ.get("SUPABASE_JWT_SECRET", ""),
        "AI_PROVIDER": os.environ.get("AI_PROVIDER", "openai_compatible").strip().lower(),
        "AI_API_KEY": os.environ.get("AI_API_KEY", ""),
        "AI_MODEL": os.environ.get("AI_MODEL", ""),
        "AI_BASE_URL": os.environ.get("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
        "AI_JSON_MODE": _bool("AI_JSON_MODE", True),
        "AI_TIMEOUT_SECONDS": _int("AI_TIMEOUT_SECONDS", 60),
        "AI_REASONING_EFFORT": os.environ.get("AI_REASONING_EFFORT", "").strip().lower(),
        "AI_QUESTION_WORKERS": _int("AI_QUESTION_WORKERS", 2),
        "AI_MAX_RETRIES": _int("AI_MAX_RETRIES", 3),
        "AI_RATE_LIMIT_COUNT": _int("AI_RATE_LIMIT_COUNT", 20),
        "AI_RATE_LIMIT_WINDOW_SECONDS": _int("AI_RATE_LIMIT_WINDOW_SECONDS", 3600),
        "EVAL_WORKERS": _int("EVAL_WORKERS", 3),
        "MAX_RESUME_MB": max_mb,
        "MAX_CONTENT_LENGTH": (max_mb + 1) * 1024 * 1024,
        "RESUME_BUCKET": os.environ.get("RESUME_BUCKET", "resumes"),
        "MAX_RESUMES_PER_USER": _int("MAX_RESUMES_PER_USER", 5),
    }
