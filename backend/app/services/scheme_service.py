"""Service orchestrating government scheme catalog, ingestion, vector RAG, and eligibility matching."""

from pathlib import Path
import sys
from typing import Any, Dict, List, Optional, Tuple
import uuid

from sqlalchemy.orm import Session

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.append(str(_REPO_ROOT))

from ai_engine.rag_engine import (  # noqa: E402
    OFFICIAL_SCHEMES_SEED,
    chunk_text,
    clean_document_text,
    compute_text_embedding,
    detect_prompt_injection,
    evaluate_scheme_eligibility,
    synthesize_rag_answer,
)
from app.core.exceptions import AppException  # noqa: E402
from app.core.logging import request_id_ctx  # noqa: E402
from app.core.security import ROLE_ADVISOR, ROLE_ENTREPRENEUR, ROLE_SUPER_ADMIN  # noqa: E402
from app.models.auth import User  # noqa: E402
from app.models.business import Business  # noqa: E402
from app.models.scheme import Scheme  # noqa: E402
from app.repositories.auth_repository import AuthRepository  # noqa: E402
from app.repositories.business_repository import BusinessRepository  # noqa: E402
from app.repositories.scheme_repository import EMBEDDING_MODEL_NAME, SchemeRepository  # noqa: E402
from app.schemas.scheme import (  # noqa: E402
    EligibilityCheckRequest,
    EligibilityMatchItem,
    RagCitationItem,
    RagQueryRequest,
    RagQueryResponse,
    SchemeIngestRequest,
    SchemeResponse,
)


def _build_chunks_and_vectors(raw_text: str) -> List[Tuple[str, List[float]]]:
    cleaned = clean_document_text(raw_text)
    chunks = chunk_text(cleaned, max_chars=420, overlap=60)
    return [(chunk, compute_text_embedding(chunk)) for chunk in chunks]


class SchemeService:
    """Provides seeded official scheme discovery, eligibility evaluation, and grounded RAG."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = SchemeRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)

    def ensure_seeded(self) -> None:
        """Seed official reference schemes, chunks, rules, and vectors on initial access."""
        if self.repo.count_schemes() > 0:
            return
        for item in OFFICIAL_SCHEMES_SEED:
            self.repo.create_or_update_scheme_with_chunks(
                scheme_data=item,
                source_documents=item.get("source_documents", []),
                rules_data=item.get("rules", []),
                chunks_and_vectors_builder=_build_chunks_and_vectors,
            )

    def _serialize_scheme(self, scheme: Scheme) -> SchemeResponse:
        return SchemeResponse(
            id=scheme.id,
            slug=scheme.slug,
            name=scheme.name,
            issuing_authority=scheme.issuing_authority,
            level=scheme.level,
            category=scheme.category,
            sectors=scheme.sectors or [],
            description=scheme.description,
            benefits=scheme.benefits,
            eligibility_summary=scheme.eligibility_summary,
            required_documents=scheme.required_documents or [],
            application_steps=scheme.application_steps or [],
            official_source_title=scheme.official_source_title,
            official_url=scheme.official_url,
            last_verified_date=scheme.last_verified_date,
            chunk_count=len(scheme.chunks) if scheme.chunks else 0,
            created_at=scheme.created_at,
        )

    def list_schemes(
        self,
        *,
        q: str = "",
        level: str = "",
        category: str = "",
    ) -> List[SchemeResponse]:
        self.ensure_seeded()
        schemes = self.repo.list_schemes(q=q, level=level, category=category)
        return [self._serialize_scheme(s) for s in schemes]

    def get_scheme(self, scheme_id: uuid.UUID) -> SchemeResponse:
        self.ensure_seeded()
        scheme = self.repo.get_by_id(scheme_id)
        if scheme is None:
            raise AppException("SCHEME_NOT_FOUND", "Government scheme not found", 404)
        return self._serialize_scheme(scheme)

    def ingest_scheme(
        self,
        admin_user: User,
        payload: SchemeIngestRequest,
        ip_address: str = "",
    ) -> SchemeResponse:
        self.ensure_seeded()
        if self.repo.get_by_slug(payload.slug) is not None:
            raise AppException("CONFLICT", f"Scheme slug '{payload.slug}' already exists", 409)

        guard = detect_prompt_injection(payload.document_content)
        if not guard["is_safe"]:
            raise AppException("UNSAFE_DOCUMENT", str(guard["reason"]), 400)

        created = self.repo.create_or_update_scheme_with_chunks(
            scheme_data={
                "slug": payload.slug,
                "name": payload.name.strip(),
                "issuing_authority": payload.issuing_authority.strip(),
                "level": payload.level.strip(),
                "category": payload.category.strip(),
                "sectors": payload.sectors,
                "description": payload.description.strip(),
                "benefits": payload.benefits.strip(),
                "eligibility_summary": payload.eligibility_summary.strip(),
                "required_documents": payload.required_documents,
                "application_steps": payload.application_steps,
                "official_source_title": payload.official_source_title.strip(),
                "official_url": payload.official_url.strip(),
                "last_verified_date": payload.last_verified_date,
            },
            source_documents=[
                {
                    "title": payload.document_title.strip(),
                    "url": payload.official_url.strip(),
                    "content": payload.document_content,
                }
            ],
            rules_data=payload.rules,
            chunks_and_vectors_builder=_build_chunks_and_vectors,
        )
        self.auth_repo.log_audit(
            actor_user_id=admin_user.id,
            action="scheme.ingested",
            resource_type="scheme",
            resource_id=str(created.id),
            detail=f"slug={created.slug}; chunks={len(created.chunks)}",
            ip_address=ip_address,
            request_id=request_id_ctx.get(),
        )
        return self._serialize_scheme(created)

    def _resolve_profile(
        self,
        user: User,
        business_id: Optional[uuid.UUID],
        fallback_category: str = "Rural Retail",
        fallback_type: str = "Sole Proprietorship",
        fallback_investment: float = 150000.0,
        fallback_employees: int = 2,
        is_woman_owned: bool = False,
        is_sc_st: bool = False,
        shg_member: bool = False,
    ) -> Dict[str, Any]:
        business: Optional[Business] = None
        if business_id is not None:
            business = self.biz_repo.get_by_id(business_id)
            if business is None:
                raise AppException("BUSINESS_NOT_FOUND", "Business not found", 404)
            role = user.role.name if user.role else ROLE_ENTREPRENEUR
            if role not in {ROLE_SUPER_ADMIN, ROLE_ADVISOR} and business.owner_id != user.id:
                raise AppException("FORBIDDEN", "You do not have access to this business", 403)

        return {
            "business_name": business.name if business else "",
            "business_category": business.category if business else fallback_category,
            "business_type": business.business_type if business else fallback_type,
            "initial_investment": business.initial_investment if business else fallback_investment,
            "employees": business.employees if business else fallback_employees,
            "is_woman_owned": is_woman_owned,
            "is_sc_st": is_sc_st,
            "shg_member": shg_member,
        }

    def check_eligibility(
        self,
        user: User,
        payload: EligibilityCheckRequest,
    ) -> List[EligibilityMatchItem]:
        self.ensure_seeded()
        profile = self._resolve_profile(
            user=user,
            business_id=payload.business_id,
            fallback_category=payload.business_category,
            fallback_type=payload.business_type,
            fallback_investment=payload.initial_investment,
            fallback_employees=payload.employees,
            is_woman_owned=payload.is_woman_owned,
            is_sc_st=payload.is_sc_st,
            shg_member=payload.shg_member,
        )

        schemes = self.repo.list_schemes()
        matches: List[EligibilityMatchItem] = []
        for s in schemes:
            scheme_dict = {
                "id": str(s.id),
                "slug": s.slug,
                "name": s.name,
                "issuing_authority": s.issuing_authority,
                "level": s.level,
                "category": s.category,
                "benefits": s.benefits,
                "eligibility_summary": s.eligibility_summary,
                "required_documents": s.required_documents or [],
                "official_source_title": s.official_source_title,
                "official_url": s.official_url,
                "last_verified_date": s.last_verified_date,
                "rules": [
                    {
                        "rule_code": r.rule_code,
                        "description": r.description,
                        "rule_type": r.rule_type,
                        "rule_config": r.rule_config or {},
                        "is_mandatory": r.is_mandatory,
                    }
                    for r in (s.rules or [])
                ],
            }
            evaluated = evaluate_scheme_eligibility(scheme_dict, profile)
            matches.append(EligibilityMatchItem(**evaluated))

        matches.sort(key=lambda item: item.match_score, reverse=True)
        return matches

    def query_rag(
        self,
        user: User,
        payload: RagQueryRequest,
        ip_address: str = "",
    ) -> RagQueryResponse:
        self.ensure_seeded()
        eligibility_matches: List[Dict[str, Any]] = []
        if payload.business_id is not None or payload.is_woman_owned or payload.is_sc_st or payload.shg_member:
            req = EligibilityCheckRequest(
                business_id=payload.business_id,
                is_woman_owned=payload.is_woman_owned,
                is_sc_st=payload.is_sc_st,
                shg_member=payload.shg_member,
            )
            eligibility_matches = [m.model_dump() for m in self.check_eligibility(user, req)]

        # Enforce chunk access-level permission boundary + native pgvector HNSW when active
        q_vec = compute_text_embedding(payload.question)
        chunks = self.repo.semantic_retrieve_chunks(
            query_vec=q_vec,
            allowed_access_levels=["public_scheme"],
            top_k=max(8, payload.top_k * 3),
        )

        result = synthesize_rag_answer(
            question=payload.question,
            candidate_chunks=chunks,
            eligibility_matches=eligibility_matches,
            top_k=payload.top_k,
        )

        if result["blocked"]:
            self.auth_repo.log_audit(
                actor_user_id=user.id,
                action="rag.prompt_injection_blocked",
                resource_type="scheme_rag",
                resource_id="",
                detail="blocked_rules=" + ",".join(str(r) for r in result["blocked_rules"]),
                ip_address=ip_address,
                request_id=request_id_ctx.get(),
            )

        return RagQueryResponse(
            blocked=bool(result["blocked"]),
            blocked_rules=list(result["blocked_rules"]),
            answer=str(result["answer"]),
            citations=[RagCitationItem(**c) for c in result["citations"]],
            matched_schemes=list(result["matched_schemes"]),
            grounding_notice=str(result["grounding_notice"]),
            embedding_model=EMBEDDING_MODEL_NAME,
        )
