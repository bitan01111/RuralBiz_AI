# RuralBiz AI — Architecture Documentation Index

- [System Architecture](../../ARCHITECTURE.md)
- [Database Architecture & Migration Plan](../database/schema_plan.md)
- [API Design Conventions](../API/conventions.md)
- [ML Engineering Standards](../ML/pipeline_standards.md)
- [Enterprise Security Baseline](../security/security_baseline.md)

## Module Boundaries
| Module | Responsibility | Primary Stack |
| :--- | :--- | :--- |
| `frontend/` | Web UI for Entrepreneur, Advisor, Document Verifier & Super Admin | React 18, TypeScript, Vite, Tailwind, Recharts, TanStack Query |
| `backend/` | REST API, Auth/RBAC, Business Logic, Repositories, Background Jobs | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic |
| `ai_engine/` | Trainable ML models, RAG pipeline, OCR/Document AI, Multilingual NLP | Scikit-learn, XGBoost, LightGBM, Transformers, MLflow, Tesseract/PaddleOCR |
| `blockchain/` | SHA-256 document hash registry and tamper-evident audit events | Solidity, Hardhat/Web3 |
| `infrastructure/` | Container builds, Nginx reverse proxy, Prometheus/Grafana monitoring | Docker, Nginx, Prometheus, Grafana, MinIO |
