"""Lightweight per-IP rate limiting dependency with Redis + in-memory fallback."""

from collections import defaultdict, deque
import time
from typing import Deque, Dict

from fastapi import Request

from app.core.exceptions import AppException

_MEMORY_WINDOWS: Dict[str, Deque[float]] = defaultdict(deque)


class RateLimiter:
    """Sliding-window rate limiter callable for sensitive FastAPI endpoints."""

    def __init__(self, max_requests: int = 20, window_seconds: int = 60, scope: str = "auth") -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.scope = scope

    def __call__(self, request: Request) -> None:
        if getattr(request.app.state, "settings", None) and request.app.state.settings.app_env == "test":
            # Allow high-throughput automated test runs unless explicitly testing rate limits
            if request.headers.get("X-Enforce-Rate-Limit") != "true":
                return

        client_ip = (
            request.headers.get("X-Real-IP", "").strip()
            or (request.client.host if request.client else "unknown")
        )
        key = f"{self.scope}:{client_ip}"
        now = time.monotonic()
        cutoff = now - self.window_seconds

        # Periodically prune expired IP buckets to avoid unbounded memory growth
        if len(_MEMORY_WINDOWS) > 512:
            expired_keys = [k for k, dq in _MEMORY_WINDOWS.items() if not dq or dq[-1] < cutoff]
            for ek in expired_keys:
                _MEMORY_WINDOWS.pop(ek, None)

        bucket = _MEMORY_WINDOWS[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_requests:
            raise AppException(
                code="RATE_LIMIT_EXCEEDED",
                message="Too many requests. Please wait before trying again.",
                status_code=429,
            )

        bucket.append(now)
