"""Automatic PostgreSQL pgvector extension, HNSW index sync, and native similarity search helper."""

from typing import Any, Dict, List, Sequence
import uuid

from sqlalchemy import text
from sqlalchemy.orm import Session


def is_postgres_with_pgvector(db: Session) -> bool:
    """Return True only when connected to PostgreSQL and the pgvector extension is installed."""
    bind = db.get_bind()
    if bind is None or bind.dialect.name != "postgresql":
        return False
    try:
        available = db.scalar(
            text("SELECT EXISTS(SELECT 1 FROM pg_available_extensions WHERE name = 'vector')")
        )
        return bool(available)
    except Exception:
        return False


def ensure_pgvector_schema_and_sync(db: Session, dimensions: int = 128) -> Dict[str, Any]:
    """Automatically enable pgvector, create native vector(N) column + HNSW index, and backfill rows."""
    if not is_postgres_with_pgvector(db):
        bind = db.get_bind()
        dialect = bind.dialect.name if bind is not None else "unknown"
        return {
            "enabled": False,
            "dialect": dialect,
            "reason": "Native pgvector inactive (SQLite or vector extension not installed on Postgres host); JSON + Python cosine similarity active.",
        }

    db.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    db.execute(
        text(
            f"ALTER TABLE embeddings ADD COLUMN IF NOT EXISTS embedding_vec vector({int(dimensions)})"
        )
    )
    db.execute(
        text(
            """
            CREATE INDEX IF NOT EXISTS ix_embeddings_embedding_vec_hnsw
            ON embeddings USING hnsw (embedding_vec vector_cosine_ops)
            """
        )
    )

    # Backfill any embeddings rows whose vector JSON hasn't been mirrored into embedding_vec yet
    rows = db.execute(
        text("SELECT id, vector FROM embeddings WHERE embedding_vec IS NULL")
    ).fetchall()
    synced = 0
    for row_id, vec in rows:
        if isinstance(vec, list) and len(vec) == dimensions:
            vec_literal = "[" + ",".join(str(float(x)) for x in vec) + "]"
            db.execute(
                text("UPDATE embeddings SET embedding_vec = CAST(:vec AS vector) WHERE id = :id"),
                {"vec": vec_literal, "id": row_id},
            )
            synced += 1

    db.commit()
    return {"enabled": True, "dialect": "postgresql", "backfilled_rows": synced}


def sync_single_embedding_to_pgvector(
    db: Session,
    chunk_id: uuid.UUID,
    vector: Sequence[float],
) -> None:
    """Write native pgvector value for a newly inserted chunk when PostgreSQL+pgvector is active."""
    if not is_postgres_with_pgvector(db):
        return
    vec_literal = "[" + ",".join(str(float(x)) for x in vector) + "]"
    db.execute(
        text(
            "UPDATE embeddings SET embedding_vec = CAST(:vec AS vector) WHERE chunk_id = :chunk_id"
        ),
        {"vec": vec_literal, "chunk_id": chunk_id},
    )


def search_chunks_pgvector(
    db: Session,
    query_vec: Sequence[float],
    allowed_access_levels: List[str],
    top_k: int = 8,
) -> List[Dict[str, Any]]:
    """Run native pgvector cosine distance (<=>) query ordered by similarity."""
    vec_literal = "[" + ",".join(str(float(x)) for x in query_vec) + "]"
    sql = text(
        """
        SELECT
            kc.id AS chunk_id,
            s.id AS scheme_id,
            s.slug AS scheme_slug,
            s.name AS scheme_name,
            s.issuing_authority,
            s.official_source_title,
            s.official_url,
            s.eligibility_summary,
            s.benefits,
            s.required_documents,
            s.last_verified_date,
            kc.content,
            e.vector,
            (1.0 - (e.embedding_vec <=> CAST(:qvec AS vector))) AS pg_cosine_sim
        FROM knowledge_chunks kc
        JOIN schemes s ON s.id = kc.scheme_id
        JOIN embeddings e ON e.chunk_id = kc.id
        WHERE s.is_active = TRUE
          AND kc.access_level = ANY(:levels)
          AND e.embedding_vec IS NOT NULL
        ORDER BY e.embedding_vec <=> CAST(:qvec AS vector) ASC
        LIMIT :top_k
        """
    )
    rows = db.execute(
        sql, {"qvec": vec_literal, "levels": allowed_access_levels, "top_k": int(top_k)}
    ).mappings().all()
    return [dict(r) for r in rows]
