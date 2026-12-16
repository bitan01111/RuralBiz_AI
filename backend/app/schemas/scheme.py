"""Pydantic v2 schemas for government schemes, RAG citations, ingestion, and eligibility matching."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field


class SchemeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    name: str
    issuing_authority: str
    level: str
    category: str
    sectors: List[str]
    description: str
    benefits: str
    eligibility_summary: str
    required_documents: List[str]
    application_steps: List[str]
    official_source_title: str
    official_url: str
    last_verified_date: str
    chunk_count: int = 0
    created_at: datetime


class SchemeIngestRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slug: str = Field(min_length=3, max_length=80, pattern=r"^[a-z0-9-]+$")
    name: str = Field(min_length=4, max_length=220)
    issuing_authority: str = Field(min_length=3, max_length=200)
    level: str = Field(min_length=3, max_length=60)
    category: str = Field(min_length=3, max_length=80)
    sectors: List[str] = Field(default_factory=list)
    description: str = Field(min_length=10)
    benefits: str = Field(min_length=5)
    eligibility_summary: str = Field(min_length=5)
    required_documents: List[str] = Field(default_factory=list)
    application_steps: List[str] = Field(default_factory=list)
    official_source_title: str = Field(min_length=3, max_length=220)
    official_url: str = Field(min_length=8, max_length=500)
    last_verified_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    document_title: str = Field(default="Official Policy Text", max_length=220)
    document_content: str = Field(min_length=30)
    rules: List[Dict[str, Any]] = Field(default_factory=list)


class EligibilityCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_id: Optional[uuid.UUID] = None
    business_category: str = Field(default="Rural Retail", max_length=100)
    business_type: str = Field(default="Sole Proprietorship", max_length=80)
    initial_investment: float = Field(default=150000.0, ge=0)
    employees: int = Field(default=2, ge=1)
    is_woman_owned: bool = False
    is_sc_st: bool = False
    shg_member: bool = False


class EligibilityMatchItem(BaseModel):
    scheme_id: str
    slug: str
    name: str
    issuing_authority: str
    level: str
    category: str
    match_score: int
    eligibility_status: str
    matched_reasons: List[str]
    conditions_to_verify: List[str]
    benefits: str
    required_documents: List[str]
    official_source_title: str
    official_url: str
    last_verified_date: str
    disclaimer: str


class RagQueryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=3, max_length=600)
    business_id: Optional[uuid.UUID] = None
    is_woman_owned: bool = False
    is_sc_st: bool = False
    shg_member: bool = False
    top_k: int = Field(default=3, ge=1, le=6)


class RagCitationItem(BaseModel):
    scheme_name: str
    source_title: str
    issuing_authority: str
    official_url: str
    eligibility_conditions: str
    benefits: str
    required_documents: List[str]
    last_verified_date: str
    relevance_score: float


class RagQueryResponse(BaseModel):
    blocked: bool
    blocked_rules: List[str]
    answer: str
    citations: List[RagCitationItem]
    matched_schemes: List[Dict[str, Any]]
    grounding_notice: str
    embedding_model: str
