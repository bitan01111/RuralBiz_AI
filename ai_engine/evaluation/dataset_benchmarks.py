"""Real dataset benchmark runner evaluating models trained on private_datasets/."""

import json
from pathlib import Path
from typing import Any, Dict

from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ai_engine.data_loaders import (
    load_repayment_behavior_dataset,
    lookup_district_crop_weather,
)
from ai_engine.model_registry.store import compute_eda_summary, save_model_bundle


def train_and_benchmark_real_datasets(version: str = "v1.1.0-real") -> Dict[str, Any]:
    """Train & evaluate models on real uploaded datasets stored inside private_datasets/."""
    results: Dict[str, Any] = {"datasets": {}}

    # 1. Rural Financial Resource Repayment Behavior (1,600 rows)
    rep_df = load_repayment_behavior_dataset()
    if rep_df is not None:
        feature_cols = [c for c in rep_df.columns if c != "Repayment_Behavior"]
        X_tr, X_te, y_tr, y_te = train_test_split(
            rep_df[feature_cols],
            rep_df["Repayment_Behavior"],
            test_size=0.2,
            random_state=42,
            stratify=rep_df["Repayment_Behavior"],
        )
        candidates = {
            "LogisticRegression": Pipeline(
                [("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=1000, random_state=42))]
            ),
            "RandomForestClassifier": RandomForestClassifier(
                n_estimators=180, max_depth=8, random_state=42
            ),
        }
        comparison = []
        best_name, best_pipe, best_metrics, best_f1 = "", None, {}, -1.0
        for name, pipe in candidates.items():
            pipe.fit(X_tr, y_tr)
            preds = pipe.predict(X_te)
            probs = pipe.predict_proba(X_te)[:, 1]
            m = {
                "accuracy": round(float(accuracy_score(y_te, preds)), 4),
                "precision": round(float(precision_score(y_te, preds, zero_division=0)), 4),
                "recall": round(float(recall_score(y_te, preds, zero_division=0)), 4),
                "f1": round(float(f1_score(y_te, preds, zero_division=0)), 4),
                "roc_auc": round(float(roc_auc_score(y_te, probs)), 4),
            }
            comparison.append({"algorithm": name, **m})
            if m["f1"] > best_f1:
                best_f1, best_name, best_pipe, best_metrics = m["f1"], name, pipe, m

        eda = compute_eda_summary(rep_df, target_col="Repayment_Behavior")
        eda["is_synthetic"] = False
        eda["source"] = "private_datasets/rural_financial_resource/rural_financial_resource_allocation.csv"
        save_model_bundle(
            model_name="rural_repayment_behavior",
            model_version=version,
            algorithm=best_name,
            task_type="binary_classification",
            pipeline=best_pipe,
            metrics=best_metrics,
            feature_names=feature_cols,
            eda_summary=eda,
            comparison_results=comparison,
            extra={"is_synthetic_training_data": False},
        )
        results["datasets"]["rural_repayment_behavior"] = {
            "row_count": int(len(rep_df)),
            "is_synthetic_training_data": False,
            "best_algorithm": best_name,
            "metrics": best_metrics,
        }

    # 2. Historical Weather & Crop Yield Lookup check (50,765 rows across 311 districts)
    sample_geo = lookup_district_crop_weather("Uttar Pradesh", "Barabanki")
    results["datasets"]["weather_crop_historical"] = sample_geo

    out_path = (
        Path(__file__).resolve().parents[1]
        / "model_registry"
        / "artifacts"
        / "real_dataset_benchmark.json"
    )
    out_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


if __name__ == "__main__":
    print(json.dumps(train_and_benchmark_real_datasets(), indent=2))
