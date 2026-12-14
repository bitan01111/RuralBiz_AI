# Enterprise Security Baseline

## Phase 1 Controls
- **Environment-Driven Secrets**: Zero hardcoded credentials; `.env` is gitignored and `.env.example` documents required keys.
- **HTTP Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and strict CORS origin allowlisting.
- **Input Validation**: Strict Pydantic v2 validation (`extra="forbid"` on sensitive payloads) and sanitized error messages (no stack trace leaks in non-debug responses).
- **Rate Limiting & Proxy Hygiene**: Nginx rate-limit zones + backend request correlation IDs.
- **Privacy & Blockchain Boundary**: Raw documents and PII are stored in private MinIO/S3 buckets with access checks; only SHA-256 digests and verification statuses are anchored on-chain.
- **Authoritative Verification Policy**: A SHA-256 hash proves integrity (unchanged bytes), never issuer authenticity. High-stakes documents require human verifier review or official issuer checks.
