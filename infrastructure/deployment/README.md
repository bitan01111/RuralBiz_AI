# Deployment Guide (Phase 1 Baseline)

1. Copy `.env.example` to `.env` and replace every `CHANGE_ME_*` secret.
2. Start the full stack with `docker compose up --build -d`.
3. Verify services:
   - Nginx Gateway: `http://localhost`
   - Backend OpenAPI Docs: `http://localhost:8000/docs`
   - Backend Health: `http://localhost:8000/api/v1/health/ready`
   - Prometheus: `http://localhost:9090`
   - Grafana: `http://localhost:3001`
   - MinIO Console: `http://localhost:9001`

Production Kubernetes / Terraform manifests and TLS termination hardening are expanded in Phase 10.
