"""Phase 5 Grounded Government Scheme RAG, Prompt Guardrails, and Eligibility Engine."""

from ai_engine.rag_engine.corpus import OFFICIAL_SCHEMES_SEED, chunk_text, clean_document_text
from ai_engine.rag_engine.eligibility import evaluate_scheme_eligibility
from ai_engine.rag_engine.guardrails import detect_prompt_injection
from ai_engine.rag_engine.rag_assistant import synthesize_rag_answer
from ai_engine.rag_engine.retriever import (
    EMBEDDING_DIM,
    compute_text_embedding,
    cosine_similarity,
    rank_chunks_semantic,
)

__all__ = [
    "EMBEDDING_DIM",
    "OFFICIAL_SCHEMES_SEED",
    "chunk_text",
    "clean_document_text",
    "compute_text_embedding",
    "cosine_similarity",
    "detect_prompt_injection",
    "evaluate_scheme_eligibility",
    "rank_chunks_semantic",
    "synthesize_rag_answer",
]
