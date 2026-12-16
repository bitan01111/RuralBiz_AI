"""Phase 7 Multilingual NLP, Language Registry, and Authorized Tool Assistant Engine."""

from ai_engine.multilingual.assistant_router import (
    classify_assistant_intent,
    format_multilingual_response,
)
from ai_engine.multilingual.languages import (
    LANGUAGE_REGISTRY,
    detect_script_language,
    list_supported_languages,
    normalize_language_code,
)

__all__ = [
    "LANGUAGE_REGISTRY",
    "classify_assistant_intent",
    "detect_script_language",
    "format_multilingual_response",
    "list_supported_languages",
    "normalize_language_code",
]
