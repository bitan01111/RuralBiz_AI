"""Request correlation ID, security headers, access logging, and Prometheus metrics middleware."""

import logging
import time
import uuid

from prometheus_client import Counter, Histogram
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.logging import request_id_ctx

logger = logging.getLogger("ruralbiz.http")

HTTP_REQUEST_COUNT = Counter(
    "ruralbiz_http_requests_total",
    "Total HTTP requests processed by RuralBiz AI backend",
    ["method", "path", "status_code"],
)

HTTP_REQUEST_LATENCY = Histogram(
    "ruralbiz_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
)


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Attaches request IDs, security headers, structured access logs, and metrics."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        token = request_id_ctx.set(req_id)
        start = time.perf_counter()

        try:
            response = await call_next(request)
            duration_s = time.perf_counter() - start
            duration_ms = round(duration_s * 1000, 2)

            route = request.scope.get("route")
            route_path = getattr(route, "path", request.url.path)

            HTTP_REQUEST_COUNT.labels(
                method=request.method,
                path=route_path,
                status_code=str(response.status_code),
            ).inc()
            HTTP_REQUEST_LATENCY.labels(method=request.method, path=route_path).observe(duration_s)

            response.headers["X-Request-ID"] = req_id
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["X-XSS-Protection"] = "0"
            response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            response.headers["Permissions-Policy"] = "geolocation=(), camera=()"
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
            )
            if request.url.path.startswith("/api/v1/auth") or request.url.path.startswith(
                "/api/v1/documents"
            ):
                response.headers["Cache-Control"] = "no-store"

            logger.info(
                "HTTP request completed",
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": response.status_code,
                    "duration_ms": duration_ms,
                },
            )
            return response
        finally:
            request_id_ctx.reset(token)
