# RuralBiz AI

**AI-Driven Hyper-Local Business Advisory & Financial Intelligence Platform for Rural India**

RuralBiz AI is an enterprise-grade, full-stack platform designed to empower rural micro-entrepreneurs, financial advisors, and document verifiers with structured business planning, hyperlocal opportunity intelligence, explainable financial risk and forecasting models, grounded government-scheme RAG with citations, OCR document intelligence, multilingual voice/text assistance, and tamper-evident SHA-256 blockchain verification.

---

## Architecture Overview

```
RuralBliz_AI/
├── frontend/               # React + TypeScript + Vite + Tailwind + shadcn/ui + Recharts + TanStack Query
├── backend/                # FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic + PostgreSQL/pgvector + Redis
├── ai_engine/              # Independently trainable ML, forecasting, anomaly, OCR, RAG & multilingual modules
├── blockchain/             # Solidity DocumentRegistry contract, deployment scripts & tests
├── infrastructure/         # Dockerfiles, Nginx reverse proxy, Prometheus, Grafana & deployment configs
├── docs/                   # Architecture, database, API, ML & security documentation
├── scripts/                # Setup, seed, verification & maintenance utilities
├── .github/workflows/      # CI/CD pipelines
├── docker-compose.yml      # Full multi-service stack (Postgres/pgvector, Redis, MinIO, MLflow, API, Web, Nginx)
└── .env.example            # Environment variable template
```

## Quick Start (Local Development)

### Prerequisites
- Python 3.12+
- Node.js 20+ & npm
- PostgreSQL 16+ (with `pgvector` extension for vector search in Docker / production)
- Docker & Docker Compose (for full containerized stack)

### 1. Configure Environment
```bash
cp .env.example .env
```

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
By default, Vite serves the web app on `http://localhost:5174/` and proxies `/api/*` to `http://127.0.0.1:8000`.

### 4. Verification & ML Benchmarks
```bash
# Full backend + AI engine + frontend verification
powershell -ExecutionPolicy Bypass -File ./scripts/verify_phase1.ps1

# Generate held-out synthetic ML benchmark report
cd backend
PYTHONPATH=..:. .venv/Scripts/python.exe -m ai_engine.evaluation.benchmark_report
```

### 5. Full Stack via Docker Compose
```bash
docker compose up --build
```

## Development Phases (10 / 10 Complete)
All 10 planned delivery phases are implemented and verified in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) and [TASK_TRACKER.md](TASK_TRACKER.md):
- **Phase 1**: Repository, architecture, UI foundation, FastAPI, PostgreSQL/SQLite, Docker & configuration *(Completed)*
- **Phase 2**: Authentication, JWT rotation, RBAC & business profiles *(Completed)*
- **Phase 3**: AI business advisory, hyperlocal opportunity intelligence & business plan generator *(Completed)*
- **Phase 4**: Financial management ledger, forecasting, ML models, risk & anomaly detection *(Completed)*
- **Phase 5**: Government scheme database, semantic RAG, citations & eligibility engine *(Completed)*
- **Phase 6**: OCR/PDF extraction, NLP document classification, PII redaction & expiry alerts *(Completed)*
- **Phase 7**: Multilingual AI assistant (`en`/`hi`/`bn`) & voice integration with authorized tools *(Completed)*
- **Phase 8**: Solidity `DocumentRegistry`, SHA-256 blockchain anchoring & tamper detection *(Completed)*
- **Phase 9**: Multi-role dashboards, Business Digital Twin, What-If simulator, notifications & PDF/CSV reports *(Completed)*
- **Phase 10**: Security hardening, cross-module integration, ML benchmarks, CI/CD & documentation *(Completed)*

## Documentation
- [System Architecture](ARCHITECTURE.md)
- [Development Status](DEVELOPMENT_STATUS.md)
- [Task Tracker](TASK_TRACKER.md)
- [Docs Index](docs/architecture/overview.md)
