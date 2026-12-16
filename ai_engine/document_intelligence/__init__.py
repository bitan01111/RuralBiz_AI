"""Phase 6 Document Intelligence: OCR extraction, NLP classification, PII masking & expiry alerts."""

from ai_engine.document_intelligence.classifier import (
    DOC_CLASSES,
    classify_document_text,
    train_document_classifier,
)
from ai_engine.document_intelligence.extractor import (
    ALLOWED_EXTENSIONS,
    analyze_document_fields,
    extract_text_from_bytes,
    mask_sensitive_pii,
)

__all__ = [
    "ALLOWED_EXTENSIONS",
    "DOC_CLASSES",
    "analyze_document_fields",
    "classify_document_text",
    "extract_text_from_bytes",
    "mask_sensitive_pii",
    "train_document_classifier",
]
