-- Enable pgvector and uuid extensions on fresh PostgreSQL initialization
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
