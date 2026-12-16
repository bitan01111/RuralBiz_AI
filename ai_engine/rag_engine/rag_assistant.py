"""Grounded Government Scheme RAG assistant with mandatory citations & zero hallucination."""

from typing import Any, Dict, List

from ai_engine.rag_engine.guardrails import detect_prompt_injection
from ai_engine.rag_engine.retriever import rank_chunks_semantic


def synthesize_rag_answer(
    *,
    question: str,
    candidate_chunks: List[Dict[str, Any]],
    eligibility_matches: List[Dict[str, Any]] | None = None,
    top_k: int = 3,
) -> Dict[str, Any]:
    """Retrieve relevant official scheme chunks, validate guardrails, and produce cited response."""
    guard = detect_prompt_injection(question)
    if not guard["is_safe"]:
        return {
            "blocked": True,
            "blocked_rules": guard["blocked_rules"],
            "answer": str(guard["reason"]),
            "citations": [],
            "matched_schemes": [],
            "grounding_notice": (
                "Blocked by prompt-injection defense; only verified official scheme queries are answered."
            ),
        }

    ranked = rank_chunks_semantic(question, candidate_chunks, top_k=top_k)
    seen_slugs = set()
    citations: List[Dict[str, Any]] = []
    excerpts: List[str] = []

    for score, chunk in ranked:
        if score <= 0.04 and citations:
            continue
        slug = chunk.get("scheme_slug", "")
        if slug not in seen_slugs:
            seen_slugs.add(slug)
            citations.append(
                {
                    "scheme_name": chunk["scheme_name"],
                    "source_title": chunk["official_source_title"],
                    "issuing_authority": chunk["issuing_authority"],
                    "official_url": chunk["official_url"],
                    "eligibility_conditions": chunk["eligibility_summary"],
                    "benefits": chunk["benefits"],
                    "required_documents": chunk["required_documents"],
                    "last_verified_date": chunk["last_verified_date"],
                    "relevance_score": round(score, 3),
                }
            )
        excerpts.append(f"{chunk['scheme_name']}: {chunk['content']}")

    if not citations:
        return {
            "blocked": False,
            "blocked_rules": [],
            "answer": (
                "No closely matching scheme guidance was found in the verified scheme repository for your query. "
                "Try mentioning your sector (e.g., dairy, retail kirana, food processing, artisan craft) or "
                "requirement (loan, subsidy, SHG support)."
            ),
            "citations": [],
            "matched_schemes": [],
            "grounding_notice": "Zero unverified scheme rules fabricated.",
        }

    top_names = ", ".join(c["scheme_name"] for c in citations)
    summary_parts = [
        f"Based on verified official scheme documentation in RuralBiz AI, the most relevant programs for your query are {top_names}.",
    ]
    if excerpts:
        summary_parts.append(excerpts[0])
    if eligibility_matches:
        top_match = eligibility_matches[0]
        summary_parts.append(
            f"For your active enterprise profile, '{top_match['name']}' shows status: "
            f"{top_match['eligibility_status']} (score {top_match['match_score']}/100)."
        )
    summary_parts.append(
        "Always confirm live subsidy percentages, application windows, and eligibility directly on the official cited portals below; RuralBiz AI cannot guarantee final sanction."
    )

    return {
        "blocked": False,
        "blocked_rules": [],
        "answer": " ".join(summary_parts),
        "citations": citations,
        "matched_schemes": [
            {
                "name": m["name"],
                "match_score": m["match_score"],
                "eligibility_status": m["eligibility_status"],
            }
            for m in (eligibility_matches or [])[:3]
        ],
        "grounding_notice": (
            "Grounded strictly in persisted official scheme chunks. Never rely on unverified claims; "
            "verify current norms on cited .gov.in / .org.in portals."
        ),
    }
