"""Repository for government schemes, documents, eligibility rules, chunks, and embeddings."""

from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.pgvector_sync import (
    ensure_pgvector_schema_and_sync,
    is_postgres_with_pgvector,
    search_chunks_pgvector,
    sync_single_embedding_to_pgvector,
)
from app.models.scheme import (
    EligibilityRule,
    Embedding,
    KnowledgeChunk,
    Scheme,
    SchemeDocument,
)

EMBEDDING_MODEL_NAME = "ruralbiz-hash-svd-128d-v1"


class SchemeRepository:
    """Data-access layer for Phase 5 scheme corpus and semantic chunk store."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def count_schemes(self) -> int:
        return len(self.db.scalars(select(Scheme.id)).all())

    def get_by_slug(self, slug: str) -> Optional[Scheme]:
        return self.db.scalar(
            select(Scheme)
            .where(Scheme.slug == slug)
            .options(selectinload(Scheme.rules), selectinload(Scheme.chunks))
        )

    def get_by_id(self, scheme_id: uuid.UUID) -> Optional[Scheme]:
        return self.db.scalar(
            select(Scheme)
            .where(Scheme.id == scheme_id)
            .options(selectinload(Scheme.rules), selectinload(Scheme.chunks))
        )

    def list_schemes(
        self,
        *,
        q: str = "",
        level: str = "",
        category: str = "",
    ) -> List[Scheme]:
        stmt = (
            select(Scheme)
            .where(Scheme.is_active.is_(True))
            .options(selectinload(Scheme.rules), selectinload(Scheme.chunks))
            .order_by(Scheme.name.asc())
        )
        rows = list(self.db.scalars(stmt).all())

        q_low = q.strip().lower()
        lvl_low = level.strip().lower()
        cat_low = category.strip().lower()

        filtered: List[Scheme] = []
        for s in rows:
            if lvl_low and lvl_low != "all" and s.level.lower() != lvl_low:
                continue
            if cat_low and cat_low != "all" and s.category.lower() != cat_low:
                continue
            if q_low:
                hay = " ".join(
                    [s.name, s.issuing_authority, s.description, " ".join(s.sectors or [])]
                ).lower()
                if q_low not in hay:
                    continue
            filtered.append(s)
        return filtered

    def create_or_update_scheme_with_chunks(
        self,
        *,
        scheme_data: Dict[str, Any],
        source_documents: List[Dict[str, Any]],
        rules_data: List[Dict[str, Any]],
        chunks_and_vectors_builder: Any,
    ) -> Scheme:
        existing = self.get_by_slug(scheme_data["slug"])
        if existing is not None:
            return existing

        scheme = Scheme(
            slug=scheme_data["slug"],
            name=scheme_data["name"],
            issuing_authority=scheme_data["issuing_authority"],
            level=scheme_data["level"],
            category=scheme_data["category"],
            sectors=scheme_data.get("sectors", []),
            description=scheme_data["description"],
            benefits=scheme_data["benefits"],
            eligibility_summary=scheme_data["eligibility_summary"],
            required_documents=scheme_data.get("required_documents", []),
            application_steps=scheme_data.get("application_steps", []),
            official_source_title=scheme_data["official_source_title"],
            official_url=scheme_data["official_url"],
            last_verified_date=scheme_data["last_verified_date"],
            is_active=True,
        )
        self.db.add(scheme)
        self.db.flush()

        for rule in rules_data:
            self.db.add(
                EligibilityRule(
                    scheme_id=scheme.id,
                    rule_code=rule["rule_code"],
                    description=rule["description"],
                    rule_type=rule["rule_type"],
                    rule_config=rule.get("rule_config", {}),
                    is_mandatory=bool(rule.get("is_mandatory", False)),
                )
            )

        inserted_vectors: List[tuple[uuid.UUID, List[float]]] = []
        for doc_payload in source_documents:
            doc = SchemeDocument(
                scheme_id=scheme.id,
                title=doc_payload["title"],
                source_url=doc_payload["url"],
                content=doc_payload["content"],
            )
            self.db.add(doc)
            self.db.flush()

            chunk_items = chunks_and_vectors_builder(doc_payload["content"])
            for idx, (chunk_text_val, vector) in enumerate(chunk_items):
                chunk = KnowledgeChunk(
                    scheme_id=scheme.id,
                    document_id=doc.id,
                    chunk_index=idx,
                    content=chunk_text_val,
                    access_level="public_scheme",
                )
                self.db.add(chunk)
                self.db.flush()

                self.db.add(
                    Embedding(
                        chunk_id=chunk.id,
                        model_name=EMBEDDING_MODEL_NAME,
                        dimensions=len(vector),
                        vector=vector,
                    )
                )
                inserted_vectors.append((chunk.id, vector))

        self.db.commit()
        if is_postgres_with_pgvector(self.db):
            ensure_pgvector_schema_and_sync(self.db)
            for c_id, vec in inserted_vectors:
                sync_single_embedding_to_pgvector(self.db, c_id, vec)
            self.db.commit()

        loaded = self.get_by_id(scheme.id)
        assert loaded is not None
        return loaded

    def list_accessible_chunks_with_embeddings(
        self,
        allowed_access_levels: List[str],
    ) -> List[Dict[str, Any]]:
        stmt = (
            select(KnowledgeChunk)
            .where(KnowledgeChunk.access_level.in_(allowed_access_levels))
            .options(selectinload(KnowledgeChunk.scheme), selectinload(KnowledgeChunk.embedding))
        )
        chunks = list(self.db.scalars(stmt).all())
        results: List[Dict[str, Any]] = []
        for c in chunks:
            if not c.scheme or not c.scheme.is_active:
                continue
            results.append(
                {
                    "chunk_id": str(c.id),
                    "scheme_id": str(c.scheme.id),
                    "scheme_slug": c.scheme.slug,
                    "scheme_name": c.scheme.name,
                    "issuing_authority": c.scheme.issuing_authority,
                    "official_source_title": c.scheme.official_source_title,
                    "official_url": c.scheme.official_url,
                    "eligibility_summary": c.scheme.eligibility_summary,
                    "benefits": c.scheme.benefits,
                    "required_documents": c.scheme.required_documents,
                    "last_verified_date": c.scheme.last_verified_date,
                    "content": c.content,
                    "embedding": c.embedding.vector if c.embedding else [],
                }
            )
        return results

    def semantic_retrieve_chunks(
        self,
        *,
        query_vec: List[float],
        allowed_access_levels: List[str],
        top_k: int = 12,
    ) -> List[Dict[str, Any]]:
        """Use native pgvector SQL <=> search when active, else return all accessible chunks."""
        if is_postgres_with_pgvector(self.db):
            ensure_pgvector_schema_and_sync(self.db)
            pg_hits = search_chunks_pgvector(
                self.db,
                query_vec=query_vec,
                allowed_access_levels=allowed_access_levels,
                top_k=top_k,
            )
            if pg_hits:
                return pg_hits
        return self.list_accessible_chunks_with_embeddings(allowed_access_levels)
