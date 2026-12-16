"""Government scheme directory, document ingestion, RAG assistant, and eligibility endpoints."""

from typing import List
import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.core.security import ROLE_SUPER_ADMIN
from app.models.auth import User
from app.schemas.scheme import (
    EligibilityCheckRequest,
    EligibilityMatchItem,
    RagQueryRequest,
    RagQueryResponse,
    SchemeIngestRequest,
    SchemeResponse,
)
from app.services.scheme_service import SchemeService

router = APIRouter(prefix="/schemes", tags=["Government Schemes & RAG"])


@router.get("", response_model=List[SchemeResponse])
def list_schemes(
    q: str = Query(default="", max_length=120),
    level: str = Query(default="All", max_length=60),
    category: str = Query(default="All", max_length=80),
    db: Session = Depends(get_db),
) -> List[SchemeResponse]:
    """List verified Central & State schemes with optional search, level, and category filters."""
    return SchemeService(db).list_schemes(q=q, level=level, category=category)


@router.get("/{scheme_id}", response_model=SchemeResponse)
def get_scheme(
    scheme_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> SchemeResponse:
    """Fetch a single government scheme card with official source metadata."""
    return SchemeService(db).get_scheme(scheme_id)


@router.post(
    "/ingest",
    response_model=SchemeResponse,
    status_code=status.HTTP_201_CREATED,
)
def ingest_scheme_document(
    payload: SchemeIngestRequest,
    request: Request,
    admin_user: User = Depends(require_roles(ROLE_SUPER_ADMIN)),
    db: Session = Depends(get_db),
) -> SchemeResponse:
    """Super Admin endpoint: clean, chunk, embed, and index a new official scheme document."""
    ip = request.client.host if request.client else ""
    return SchemeService(db).ingest_scheme(admin_user, payload, ip_address=ip)


@router.post("/eligibility-check", response_model=List[EligibilityMatchItem])
def check_scheme_eligibility(
    payload: EligibilityCheckRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[EligibilityMatchItem]:
    """Evaluate enterprise profile & attributes against persisted scheme eligibility rules."""
    return SchemeService(db).check_eligibility(current_user, payload)


@router.post("/rag/query", response_model=RagQueryResponse)
def query_scheme_rag(
    payload: RagQueryRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RagQueryResponse:
    """Answer scheme questions using semantic chunk retrieval, guardrails, and citations."""
    ip = request.client.host if request.client else ""
    return SchemeService(db).query_rag(current_user, payload, ip_address=ip)
