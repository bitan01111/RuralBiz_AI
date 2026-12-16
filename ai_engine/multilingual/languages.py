"""Multilingual language registry, intent detection, and localized templates (EN/HI/BN + extensible)."""

from typing import Dict, List

LANGUAGE_REGISTRY: Dict[str, Dict[str, object]] = {
    "en": {
        "code": "en",
        "name": "English",
        "bcp47": "en-IN",
        "fully_supported": True,
        "voice_note": "Full Web Speech STT/TTS support in modern Chromium browsers.",
    },
    "hi": {
        "code": "hi",
        "name": "Hindi",
        "bcp47": "hi-IN",
        "fully_supported": True,
        "voice_note": "Supported via Chromium hi-IN speech packs; server text chat fully supported.",
    },
    "bn": {
        "code": "bn",
        "name": "Bengali",
        "bcp47": "bn-IN",
        "fully_supported": True,
        "voice_note": "Browser speech accuracy depends on OS bn-IN voices; server text chat supported.",
    },
    "as": {
        "code": "as",
        "name": "Assamese",
        "bcp47": "as-IN",
        "fully_supported": False,
        "voice_note": "Regional extension registry active; answers fall back to clear English with Assamese prompt handling.",
    },
    "or": {
        "code": "or",
        "name": "Odia",
        "bcp47": "or-IN",
        "fully_supported": False,
        "voice_note": "Regional extension registry active; answers fall back to clear English with Odia prompt handling.",
    },
}

_NAME_TO_CODE: Dict[str, str] = {
    "english": "en",
    "en": "en",
    "en-in": "en",
    "hindi": "hi",
    "hi": "hi",
    "hi-in": "hi",
    "bengali": "bn",
    "bangla": "bn",
    "bn": "bn",
    "bn-in": "bn",
    "assamese": "as",
    "as": "as",
    "as-in": "as",
    "odia": "or",
    "oriya": "or",
    "or": "or",
    "or-in": "or",
}


def normalize_language_code(lang: str | None) -> str:
    """Resolve language names or BCP-47 tags to canonical 2-letter code, defaulting to English."""
    if not lang:
        return "en"
    key = lang.strip().lower()
    if key in _NAME_TO_CODE:
        return _NAME_TO_CODE[key]
    if any("\u0980" <= ch <= "\u09FF" for ch in lang):
        return "bn"
    if any("\u0900" <= ch <= "\u097F" for ch in lang):
        return "hi"
    return "en"


def detect_script_language(text: str, preferred_lang: str = "en") -> str:
    """Detect Devanagari (hi) or Bengali script automatically, else use normalized preferred_lang."""
    if any("\u0980" <= ch <= "\u09FF" for ch in text):
        return "bn"
    if any("\u0900" <= ch <= "\u097F" for ch in text):
        return "hi"
    return normalize_language_code(preferred_lang)


def list_supported_languages() -> List[Dict[str, object]]:
    return list(LANGUAGE_REGISTRY.values())
