"""Idempotent bulk ingestion of curated rural/MSME government schemes into the RuralBiz AI database."""

from __future__ import annotations

from pathlib import Path
import sys
from typing import Dict, List

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
for p in (REPO_ROOT, BACKEND_DIR):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from ai_engine.data_loaders import load_filtered_schemes_dataset  # noqa: E402
from ai_engine.rag_engine import chunk_text, clean_document_text, compute_text_embedding  # noqa: E402
from app.core.database import get_session_factory  # noqa: E402
from app.repositories.scheme_repository import SchemeRepository  # noqa: E402


def _build_chunks_and_vectors(raw_text: str) -> List[tuple[str, List[float]]]:
    cleaned = clean_document_text(raw_text)
    chunks = chunk_text(cleaned, max_chars=420, overlap=60)
    return [(chunk, compute_text_embedding(chunk)) for chunk in chunks]


def _normalize_level(raw_level: str) -> str:
    low = (raw_level or "").strip().lower()
    if "central" in low:
        return "Central Government"
    if "state" in low:
        return "State Government"
    return (raw_level or "Central Government").strip()[:60]


def _extract_sectors(category: str, tags: str) -> List[str]:
    items = [part.strip() for part in f"{category},{tags}".split(",") if part.strip()]
    seen: set[str] = set()
    unique: List[str] = []
    for item in items:
        key = item.lower()
        if key not in seen:
            seen.add(key)
            unique.append(item[:50])
        if len(unique) >= 6:
            break
    return unique or ["Rural Enterprise"]


def _split_steps(raw_text: str, max_items: int = 5) -> List[str]:
    parts = [p.strip(" .;-") for p in raw_text.replace("\n", ". ").split(". ") if p.strip()]
    return [p[:220] for p in parts[:max_items]] if parts else ["Check eligibility and apply via official portal"]


def ingest_curated_schemes(limit: int = 0) -> Dict[str, int]:
    """Ingest curated schemes from private_datasets/schemes/rural_msme_schemes_filtered.csv."""
    df = load_filtered_schemes_dataset()
    if df is None or df.empty:
        raise FileNotFoundError("Missing private_datasets/schemes/rural_msme_schemes_filtered.csv")

    if limit > 0:
        df = df.head(limit)

    SessionLocal = get_session_factory()
    db = SessionLocal()
    inserted = 0
    skipped = 0
    try:
        from app.models.scheme import Scheme  # noqa: E402
        from sqlalchemy import select  # noqa: E402

        repo = SchemeRepository(db)
        existing_slugs = set(db.scalars(select(Scheme.slug)).all())

        for idx, row in df.iterrows():
            slug = str(row["slug"]).strip()[:80]
            if not slug or slug in existing_slugs:
                skipped += 1
                continue

            name = str(row["scheme_name"]).strip()[:220] or slug
            level = _normalize_level(str(row["level"]))
            raw_cat = str(row["schemeCategory"]).strip()
            category = (raw_cat.split(",")[0].strip() or "Rural & MSME Schemes")[:80]
            tags = str(row.get("tags", "")).strip()
            details = str(row["details"]).strip() or name
            benefits = str(row["benefits"]).strip() or details
            eligibility = str(row["eligibility"]).strip() or "Refer to official scheme guidelines."
            application = str(row.get("application", "")).strip()
            documents = str(row.get("documents", "")).strip()
            url = str(row.get("official_portal_ref", f"https://www.myscheme.gov.in/schemes/{slug}")).strip()[:500]
            if not url.startswith("https://"):
                url = f"https://www.myscheme.gov.in/schemes/{slug}"[:500]

            doc_content = " ".join(
                part for part in (
                    f"{name} ({level}, {category}).",
                    f"Details: {details}",
                    f"Benefits: {benefits}",
                    f"Eligibility: {eligibility}",
                ) if part
            )

            repo.create_or_update_scheme_with_chunks(
                scheme_data={
                    "slug": slug,
                    "name": name,
                    "issuing_authority": f"{level} / MyScheme Directory"[:200],
                    "level": level,
                    "category": category,
                    "sectors": _extract_sectors(raw_cat, tags),
                    "description": details[:1800],
                    "benefits": benefits[:1800],
                    "eligibility_summary": eligibility[:1800],
                    "required_documents": _split_steps(documents, max_items=6),
                    "application_steps": _split_steps(application, max_items=6),
                    "official_source_title": f"MyScheme Portal — {name}"[:220],
                    "official_url": url,
                    "last_verified_date": "2026-12-16",
                },
                source_documents=[{"title": name[:220], "url": url, "content": doc_content[:4500]}],
                rules_data=[],
                chunks_and_vectors_builder=_build_chunks_and_vectors,
            )
            existing_slugs.add(slug)
            inserted += 1
            if inserted % 100 == 0:
                db.commit()
                print(f"Committed {inserted} schemes...")

        db.commit()
    finally:
        db.close()

    return {"inserted": inserted, "skipped": skipped, "total_dataset_rows": int(len(df))}


if __name__ == "__main__":
    print(ingest_curated_schemes())
