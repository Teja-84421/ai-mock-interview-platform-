"""Simple in-memory sliding-window rate limiter for expensive (AI) endpoints.

State is per process. For multi-instance deployments swap this for a shared store such as Redis.
"""
import threading
import time
from collections import defaultdict, deque
from functools import wraps

from flask import current_app, g

from .errors import RateLimited

_lock = threading.Lock()
_hits: dict[tuple[str, str], deque] = defaultdict(deque)


def reset_rate_limits() -> None:
    with _lock:
        _hits.clear()


def ai_rate_limit(scope: str = "ai"):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            limit = current_app.config["AI_RATE_LIMIT_COUNT"]
            window = current_app.config["AI_RATE_LIMIT_WINDOW_SECONDS"]
            now = time.monotonic()
            key = (scope, g.user_id)
            with _lock:
                q = _hits[key]
                while q and now - q[0] > window:
                    q.popleft()
                if len(q) >= limit:
                    retry = int(window - (now - q[0])) + 1
                    raise RateLimited(f"AI request limit reached. Try again in about {retry} seconds.",
                                      details={"retry_after_seconds": retry})
                q.append(now)
            return fn(*args, **kwargs)
        return wrapper
    return decorator
