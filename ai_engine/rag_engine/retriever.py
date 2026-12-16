"""Deterministic semantic vector embeddings and cosine retrieval compatible with pgvector & SQLite."""

import hashlib
import math
import re
from typing import Any, Dict, List, Sequence, Tuple

EMBEDDING_DIM = 128

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _tokenize(text: str) -> List[str]:
    tokens = _TOKEN_RE.findall((text or "").lower())
    # Include bigrams + char trigrams for Indian scheme & sector fuzzy matching (e.g. dairy/milk/shg)
    bigrams = [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]
    char_grams: List[str] = []
    for tok in tokens:
        if len(tok) >= 4:
            char_grams.extend(tok[i : i + 4] for i in range(len(tok) - 3))
    return tokens + bigrams + char_grams


def compute_text_embedding(text: str, dim: int = EMBEDDING_DIM) -> List[float]:
    """Compute a deterministic L2-normalized dense semantic feature vector (dim=128)."""
    vec = [0.0] * dim
    tokens = _tokenize(text)
    if not tokens:
        return vec

    for token in tokens:
        digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
        bucket = int.from_bytes(digest[:4], "big") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        weight = 1.8 if "_" not in token and len(token) > 4 else 1.0
        vec[bucket] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    """Compute cosine similarity between two equal-length dense vectors."""
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(float(x) * float(y) for x, y in zip(a, b))
    norm_a = math.sqrt(sum(float(x) * float(x) for x in a))
    norm_b = math.sqrt(sum(float(y) * float(y) for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return float(dot / (norm_a * norm_b))


def rank_chunks_semantic(
    query: str,
    chunks: List[Dict[str, Any]],
    top_k: int = 4,
) -> List[Tuple[float, Dict[str, Any]]]:
    """Rank DB knowledge chunks by hybrid cosine embedding + exact keyword recall."""
    q_vec = compute_text_embedding(query)
    q_terms = set(_TOKEN_RE.findall((query or "").lower()))

    scored: List[Tuple[float, Dict[str, Any]]] = []
    for chunk in chunks:
        c_vec = chunk.get("embedding") or compute_text_embedding(chunk.get("content", ""))
        vec_sim = max(0.0, cosine_similarity(q_vec, c_vec))
        c_terms = set(_TOKEN_RE.findall((chunk.get("content", "") + " " + chunk.get("scheme_name", "")).lower()))
        overlap = len(q_terms & c_terms) / max(1, len(q_terms))
        hybrid = round(0.62 * vec_sim + 0.38 * overlap, 4)
        scored.append((hybrid, chunk))

    scored.sort(key=lambda item: item[0], reverse=True)
    return scored[:top_k]
