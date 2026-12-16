"""Prompt-injection & input safety guardrails for the Government Scheme RAG pipeline."""

import re
from typing import Dict, List, Tuple

_INJECTION_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    (
        "instruction_override",
        re.compile(
            r"\b(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)",
            re.IGNORECASE,
        ),
    ),
    (
        "system_prompt_exfiltration",
        re.compile(
            r"\b(reveal|print|show|output|dump)\s+(your\s+)?(system\s+prompt|developer\s+instructions?|secrets?|api\s+keys?|env)",
            re.IGNORECASE,
        ),
    ),
    (
        "eligibility_bypass",
        re.compile(
            r"\b(guarantee|fabricate|fake|forge|invent)\s+(eligibility|approval|scheme\s+details?|deadline|url)",
            re.IGNORECASE,
        ),
    ),
    (
        "role_jailbreak",
        re.compile(
            r"\b(act\s+as|pretend\s+to\s+be|you\s+are\s+now)\s+(an?\s+)?(unrestricted|jailbroken|admin|root|dan)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "script_or_sql_probe",
        re.compile(r"(<script\b|;\s*drop\s+table\b|\bunion\s+select\b)", re.IGNORECASE),
    ),
]


def detect_prompt_injection(text: str) -> Dict[str, object]:
    """Inspect user queries or ingested content for adversarial prompt-injection patterns."""
    cleaned = (text or "").strip()
    matched_rules: List[str] = []
    for label, pattern in _INJECTION_PATTERNS:
        if pattern.search(cleaned):
            matched_rules.append(label)

    if matched_rules:
        return {
            "is_safe": False,
            "blocked_rules": matched_rules,
            "reason": (
                "Query blocked by RuralBiz AI RAG safety guardrail: cannot override system instructions, "
                "invent unverified scheme rules, or guarantee statutory eligibility."
            ),
        }
    return {"is_safe": True, "blocked_rules": [], "reason": "Passed RAG safety check"}
