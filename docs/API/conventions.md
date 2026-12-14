# API Design Conventions

## Versioning & Base Path
All HTTP endpoints live under `/api/v1`.

## Standard Response Envelope & Errors
- **Success**: Typed JSON schemas via Pydantic v2 (`response_model`).
- **Error Envelope**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation",
    "request_id": "uuid-correlation-id",
    "details": []
  }
}
```
- **Correlation**: Every request receives `X-Request-ID` (propagated or generated) and logs structured JSON telemetry.

## Phase 1 Baseline Endpoints
- `GET /api/v1/health` — Liveness probe (process health, version, environment).
- `GET /api/v1/health/ready` — Readiness probe (verifies PostgreSQL connectivity & optional Redis status).
- `GET /api/v1/meta/platform` — Public platform capabilities, module roadmap status, and API metadata.
- `GET /metrics` — Prometheus exposition endpoint for HTTP latency, request counts, and app info.
