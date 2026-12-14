# RuralBiz AI — System Architecture

## 1. Architectural Principles
1. **Strict Separation of Concerns**: `frontend/`, `backend/`, `ai_engine/`, and `blockchain/` are independently organized with clean interfaces.
2. **Database-First Persistence**: All domain state is persisted in PostgreSQL (`pgvector` enabled for scheme/knowledge embeddings) with SQLAlchemy 2.0 and Alembic migrations.
3. **Zero Fabricated Intelligence**: ML models are independently trained, evaluated on held-out splits, and versioned in MLflow/model registry. Synthetic datasets and predictions are explicitly labeled.
4. **Grounded RAG**: Government scheme retrieval validates eligibility rules and attaches authoritative citations (title, issuing authority, official URL, last verified date).
5. **Privacy-Preserving Blockchain**: Only SHA-256 document fingerprints, timestamps, and verification status metadata are recorded on-chain; PII and raw documents remain in private encrypted object storage (MinIO/S3).
6. **Defense-in-Depth Security**: JWT access/refresh rotation, RBAC + resource ownership enforcement, rate limiting, structured logging, audit trails, and prompt-injection guards.

---

## 2. Layered System Topology

```
+-------------------------------------------------------------------+
|                     User Interaction Layer                        |
|  React + TypeScript + Vite + Tailwind + Recharts + TanStack Query |
|  (Entrepreneur, Advisor, Document Verifier, Super Admin Portals)  |
+-------------------------------------------------------------------+
                                  |
                         HTTPS / Nginx Reverse Proxy
                                  |
+-------------------------------------------------------------------+
|                       Application / API Layer                     |
|     FastAPI + Pydantic v2 + Security Middleware + Rate Limiter    |
|     Endpoints -> Services -> Repositories -> SQLAlchemy Models    |
+-------------------------------------------------------------------+
          |                       |                       |
          v                       v                       v
+-------------------+   +-------------------+   +-------------------+
|    Data Layer     |   | Intelligence Layer|   |  Blockchain Layer |
| - PostgreSQL 16   |   | - Scikit-learn    |   | - Solidity 0.8.x  |
| - pgvector        |   | - XGBoost/LightGBM|   | - DocumentRegistry|
| - Redis (cache/   |   | - Time-series     |   | - SHA-256 Hashes  |
|   rate-limit/jobs)|   | - IsolationForest |   | - Tamper-evident  |
| - MinIO / S3      |   | - OCR + NLP + RAG |   |   Verification Log|
+-------------------+   +-------------------+   +-------------------+
                                  |
+-------------------------------------------------------------------+
|                    Observability & Operations                     |
|  Prometheus Metrics | Grafana Dashboards | MLflow | GitHub Actions|
+-------------------------------------------------------------------+
```

---

## 3. Target Normalized PostgreSQL Data Model (Planned across Phases 2–9)
- **Identity & Access (Phase 2)**: `roles`, `users`, `refresh_tokens`, `consent_records`
- **Entrepreneurship & Planning (Phase 2–3)**: `businesses`, `business_plans`
- **Financials & ML Telemetry (Phase 4)**: `financial_records`, `transactions`, `forecasts`, `risk_assessments`, `model_registry`, `model_predictions`
- **Schemes & RAG (Phase 5)**: `schemes`, `scheme_documents`, `eligibility_rules`, `knowledge_chunks`, `embeddings`
- **Document Intelligence & Blockchain (Phase 6 & 8)**: `documents`, `verification_logs`
- **Conversational AI (Phase 7)**: `conversations`
- **Governance & Operations (Phase 1, 6, 9)**: `notifications`, `audit_logs`, `system_health_snapshots` (operational baseline in Phase 1)

*Phase 1 establishes the core database engine, session management, Alembic migration pipeline, base declarative models (`TimestampMixin`, `UUIDPrimaryKeyMixin`), and the initial `system_settings` / `health_probe` verification table alongside `/api/v1/health` and `/api/v1/health/ready`.*

---

## 4. Backend Clean Architecture (`backend/app/`)
- `api/v1/endpoints/`: Thin HTTP route handlers, request validation, OpenAPI metadata.
- `core/`: Settings (`pydantic-settings`), database engine/session, logging, security helpers, exceptions.
- `models/`: SQLAlchemy 2.0 ORM definitions.
- `schemas/`: Pydantic v2 request/response DTOs.
- `repositories/`: Data-access abstraction over SQLAlchemy queries & ownership filters.
- `services/`: Business logic orchestration calling repositories, `ai_engine`, storage, and blockchain adapters.
- `middleware/`: Request ID correlation, structured access logging, security headers, rate limiting.
- `tasks/`: Background worker tasks (Redis/async jobs for OCR, ingestion, forecasting, reports).

---

## 5. Frontend Architecture (`frontend/src/`)
- **Design System**: Earth-and-ledger fintech aesthetic inspired by Stripe & Linear — crisp surfaces (`#F8FAFC`), deep slate ink (`#0F172A`), trustworthy rural forest emerald (`#0F766E` / `#115E59`), warm harvest amber accents (`#B45309`), and accessible `Plus Jakarta Sans` + `Inter` + `JetBrains Mono` typography.
- **State & Data**: TanStack Query for server state (`health`, API status, live system telemetry), typed fetch client with error normalization, React Router v6+ for multi-portal navigation.
- **Components**: Reusable `ui/` primitives (Button, Card, Badge, Input, Alert, Table, Tabs, Skeleton) and `layout/` shell (Sidebar, Topbar, Breadcrumbs, Mobile Drawer).
