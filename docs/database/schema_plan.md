# Database Architecture & Migration Plan

## Engine & Extensions
- **Primary RDBMS**: PostgreSQL 16+ (`pgvector` extension for `VECTOR` embeddings).
- **Migrations**: Alembic (`backend/alembic/`) with deterministic, reversible migrations (`upgrade` / `downgrade`).
- **Base Conventions**:
  - UUID primary keys (`UUID(as_uuid=True)`) for all business entities.
  - Timezone-aware UTC timestamps (`created_at`, `updated_at`) via `TimestampMixin`.
  - Explicit foreign keys with `ON DELETE` policies and composite indexes for ownership & time-series queries.

## Phase-by-Phase Schema Rollout
1. **Phase 1 (Baseline)**: `system_metadata` table verifying Alembic migration pipeline, DB connectivity, and platform schema version.
2. **Phase 2**: `roles`, `users`, `refresh_tokens`, `businesses`, `consent_records`, `audit_logs`.
3. **Phase 3**: `business_plans` (linked to `businesses` and `users`).
4. **Phase 4**: `financial_records`, `transactions`, `forecasts`, `risk_assessments`, `model_registry`, `model_predictions`.
5. **Phase 5**: `schemes`, `scheme_documents`, `eligibility_rules`, `knowledge_chunks`, `embeddings`.
6. **Phase 6 & 8**: `documents`, `verification_logs` (including on-chain tx hash & SHA-256 fingerprint).
7. **Phase 7**: `conversations`.
8. **Phase 9**: `notifications`.
