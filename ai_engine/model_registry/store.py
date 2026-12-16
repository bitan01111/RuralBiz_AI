"""Shared model artifact registry, EDA helper, and optional MLflow bridge."""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import pandas as pd

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)


def compute_eda_summary(df: pd.DataFrame, target_col: Optional[str] = None) -> Dict[str, Any]:
    """Compute concise Exploratory Data Analysis summary for a dataset."""
    numeric_cols = df.select_dtypes(include=["number"]).columns.tolist()
    stats: Dict[str, Dict[str, float]] = {}
    for col in numeric_cols[:12]:
        series = df[col].dropna()
        stats[col] = {
            "mean": round(float(series.mean()), 4) if len(series) else 0.0,
            "std": round(float(series.std(ddof=0)), 4) if len(series) else 0.0,
            "min": round(float(series.min()), 4) if len(series) else 0.0,
            "max": round(float(series.max()), 4) if len(series) else 0.0,
        }

    summary: Dict[str, Any] = {
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "missing_values": int(df.isna().sum().sum()),
        "numeric_summary": stats,
        "is_synthetic": True,
    }
    if target_col and target_col in df.columns:
        counts = df[target_col].value_counts().to_dict()
        summary["target_distribution"] = {str(k): int(v) for k, v in counts.items()}
    return summary


def save_model_bundle(
    *,
    model_name: str,
    model_version: str,
    algorithm: str,
    task_type: str,
    pipeline: Any,
    metrics: Dict[str, Any],
    feature_names: List[str],
    eda_summary: Dict[str, Any],
    comparison_results: List[Dict[str, Any]],
    extra: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Persist trained model artifact and metadata card to disk (and MLflow if available)."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    artifact_file = ARTIFACTS_DIR / f"{model_name}_{model_version}.joblib"
    metadata_file = ARTIFACTS_DIR / f"{model_name}_latest.json"

    joblib.dump(pipeline, artifact_file)

    metadata: Dict[str, Any] = {
        "model_name": model_name,
        "model_version": model_version,
        "algorithm": algorithm,
        "task_type": task_type,
        "metrics": metrics,
        "feature_names": feature_names,
        "eda_summary": eda_summary,
        "comparison_results": comparison_results,
        "artifact_path": str(artifact_file),
        "is_synthetic_training_data": True,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "extra": extra or {},
    }
    metadata_file.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    # Log real experiment telemetry to local MLflow tracking database when available
    try:
        import mlflow

        mlflow.set_tracking_uri(f"sqlite:///{(ARTIFACTS_DIR / 'mlflow.db').as_posix()}")
        mlflow.set_experiment("ruralbiz_ai_models")
        with mlflow.start_run(run_name=f"{model_name}_{model_version}"):
            mlflow.log_params(
                {
                    "model_name": model_name,
                    "model_version": model_version,
                    "algorithm": algorithm,
                    "task_type": task_type,
                    "is_synthetic": True,
                }
            )
            numeric_metrics = {
                k: float(v)
                for k, v in metrics.items()
                if isinstance(v, (int, float))
            }
            if numeric_metrics:
                mlflow.log_metrics(numeric_metrics)
            mlflow.log_artifact(str(metadata_file))
    except Exception:
        # Keep artifact persistence resilient if MLflow logging is skipped
        pass

    return metadata


def load_model_bundle(model_name: str) -> Optional[Tuple[Any, Dict[str, Any]]]:
    """Load latest trained model pipeline and metadata card if present."""
    metadata_file = ARTIFACTS_DIR / f"{model_name}_latest.json"
    if not metadata_file.exists():
        return None
    metadata = json.loads(metadata_file.read_text(encoding="utf-8"))
    artifact_path = Path(metadata["artifact_path"])
    if not artifact_path.exists():
        fallback_path = ARTIFACTS_DIR / artifact_path.name
        if not fallback_path.exists():
            return None
        artifact_path = fallback_path
    pipeline = joblib.load(artifact_path)
    return pipeline, metadata


def list_model_cards() -> List[Dict[str, Any]]:
    """Return metadata cards for all trained models in local artifact registry."""
    cards: List[Dict[str, Any]] = []
    for meta_path in sorted(ARTIFACTS_DIR.glob("*_latest.json")):
        cards.append(json.loads(meta_path.read_text(encoding="utf-8")))
    return cards
