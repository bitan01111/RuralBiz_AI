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

### 4. Full Stack via Docker Compose
```bash
docker compose up --build
```

## Development Phases
We follow a strict 10-phase delivery roadmap tracked in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) and [TASK_TRACKER.md](TASK_TRACKER.md):
- **Phase 1**: Repository, architecture, UI foundation, FastAPI, PostgreSQL, Docker & configuration *(Current)*
- **Phase 2**: Authentication, RBAC, onboarding & business profiles
- **Phase 3**: Business advisory, opportunity intelligence & business plan generator
- **Phase 4**: Financial management, forecasting, ML models, risk & anomaly detection
- **Phase 5**: Government scheme database, RAG, citations & eligibility engine
- **Phase 6**: OCR, document intelligence, verification & audit
- **Phase 7**: Multilingual AI chatbot, voice & authorized AI tools
- **Phase 8**: Blockchain document integrity & verification
- **Phase 9**: Admin/advisor dashboards, Digital Twin, simulator, notifications & reports
- **Phase 10**: Integration, security hardening, model evaluation, performance, CI/CD & deployment

## Documentation
- [System Architecture](ARCHITECTURE.md)
- [Development Status](DEVELOPMENT_STATUS.md)
- [Task Tracker](TASK_TRACKER.md)
- [Docs Index](docs/architecture/overview.md)
