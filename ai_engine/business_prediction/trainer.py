"""Trainable Business Success Prediction & K-Means Business Segmentation pipelines."""

from typing import Any, Callable, Dict, List

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    silhouette_score,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from ai_engine.data_loaders import load_business_enterprises_dataset
from ai_engine.model_registry.store import (
    compute_eda_summary,
    load_model_bundle,
    save_model_bundle,
)

SUCCESS_FEATURES = [
    "initial_investment",
    "monthly_revenue",
    "monthly_expenses",
    "employees",
    "years_numeric",
    "digital_upi_share",
    "seasonality_index",
]


def build_synthetic_business_dataset(n_samples: int = 600, seed: int = 42) -> pd.DataFrame:
    """Create labeled synthetic rural micro-enterprise dataset (is_synthetic=True)."""
    rng = np.random.default_rng(seed)
    initial_investment = rng.uniform(40000, 450000, size=n_samples)
    monthly_revenue = rng.uniform(35000, 300000, size=n_samples)
    expense_ratio = rng.uniform(0.55, 1.08, size=n_samples)
    monthly_expenses = monthly_revenue * expense_ratio
    employees = rng.integers(1, 12, size=n_samples)
    years_numeric = rng.uniform(0.3, 10.0, size=n_samples)
    digital_upi_share = rng.uniform(0.05, 0.85, size=n_samples)
    seasonality_index = rng.uniform(0.7, 1.35, size=n_samples)

    margin = (monthly_revenue - monthly_expenses) / np.maximum(monthly_revenue, 1.0)
    latent_score = (
        3.4 * margin
        + 0.08 * years_numeric
        + 0.7 * digital_upi_share
        - 0.35 * np.abs(seasonality_index - 1.0)
        + rng.normal(0, 0.18, size=n_samples)
    )
    success_label = (latent_score > 0.65).astype(int)

    return pd.DataFrame(
        {
            "initial_investment": np.round(initial_investment, 2),
            "monthly_revenue": np.round(monthly_revenue, 2),
            "monthly_expenses": np.round(monthly_expenses, 2),
            "employees": employees,
            "years_numeric": np.round(years_numeric, 2),
            "digital_upi_share": np.round(digital_upi_share, 3),
            "seasonality_index": np.round(seasonality_index, 3),
            "success": success_label,
        }
    )


def train_business_success_model(version: str = "v1.0.0") -> Dict[str, Any]:
    """Train, compare algorithms, evaluate on held-out split, and register success model."""
    df = load_business_enterprises_dataset()
    if df is None:
        df = build_synthetic_business_dataset()
    eda = compute_eda_summary(df, target_col="success")

    X = df[SUCCESS_FEATURES]
    y = df["success"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    candidate_factories: Dict[str, Callable[[], Any]] = {
        "LogisticRegression": lambda: Pipeline(
            [("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=1000, random_state=42))]
        ),
        "RandomForestClassifier": lambda: RandomForestClassifier(
            n_estimators=160, max_depth=8, random_state=42
        ),
        "XGBClassifier": lambda: XGBClassifier(
            n_estimators=140,
            max_depth=4,
            learning_rate=0.08,
            eval_metric="logloss",
            random_state=42,
        ),
    }

    comparison: List[Dict[str, Any]] = []
    best_name = ""
    best_model: Any = None
    best_metrics: Dict[str, float] = {}
    best_f1 = -1.0

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    for name, factory in candidate_factories.items():
        fold_scores: List[float] = []
        for tr_idx, va_idx in skf.split(X_train, y_train):
            fold_model = factory()
            fold_model.fit(X_train.iloc[tr_idx], y_train.iloc[tr_idx])
            fold_pred = fold_model.predict(X_train.iloc[va_idx])
            fold_scores.append(float(f1_score(y_train.iloc[va_idx], fold_pred, zero_division=0)))
        cv_f1 = float(np.mean(fold_scores))

        model = factory()
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        probs = model.predict_proba(X_test)[:, 1]
        metrics = {
            "accuracy": round(float(accuracy_score(y_test, preds)), 4),
            "precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, preds, zero_division=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
            "cv_f1_mean": round(cv_f1, 4),
        }
        comparison.append({"algorithm": name, **metrics})
        if metrics["f1"] > best_f1:
            best_f1 = metrics["f1"]
            best_name = name
            best_model = model
            best_metrics = metrics

    if hasattr(best_model, "feature_importances_"):
        importances = best_model.feature_importances_
    elif hasattr(best_model, "named_steps"):
        importances = np.abs(best_model.named_steps["clf"].coef_[0])
    else:
        importances = np.ones(len(SUCCESS_FEATURES)) / len(SUCCESS_FEATURES)

    total_imp = float(np.sum(importances)) or 1.0
    feature_importance = {
        feat: round(float(val / total_imp), 4)
        for feat, val in sorted(zip(SUCCESS_FEATURES, importances), key=lambda x: x[1], reverse=True)
    }

    return save_model_bundle(
        model_name="business_success",
        model_version=version,
        algorithm=best_name,
        task_type="binary_classification",
        pipeline=best_model,
        metrics=best_metrics,
        feature_names=SUCCESS_FEATURES,
        eda_summary=eda,
        comparison_results=comparison,
        extra={"feature_importance": feature_importance},
    )


def train_business_segmentation_model(version: str = "v1.0.0") -> Dict[str, Any]:
    """Evaluate K-Means k=3..5 by silhouette score and persist segmentation pipeline."""
    df = load_business_enterprises_dataset()
    if df is None:
        df = build_synthetic_business_dataset()
    cluster_features = ["initial_investment", "monthly_revenue", "monthly_expenses", "employees"]
    eda = compute_eda_summary(df[cluster_features])

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(df[cluster_features])

    comparison: List[Dict[str, Any]] = []
    best_k = 3
    best_sil = -1.0
    best_km: KMeans | None = None

    for k in (3, 4, 5):
        km = KMeans(n_clusters=k, n_init=10, random_state=42)
        labels = km.fit_predict(X_scaled)
        sil = float(silhouette_score(X_scaled, labels))
        comparison.append({"algorithm": f"KMeans(k={k})", "silhouette_score": round(sil, 4)})
        if sil > best_sil:
            best_sil = sil
            best_k = k
            best_km = km

    assert best_km is not None
    pipeline = Pipeline([("scaler", scaler), ("kmeans", best_km)])

    # Rank cluster centers by average monthly revenue - expenses to label clusters meaningfully
    centers_orig = scaler.inverse_transform(best_km.cluster_centers_)
    cluster_margins = [
        (idx, float(c[1] - c[2])) for idx, c in enumerate(centers_orig)
    ]
    cluster_margins.sort(key=lambda x: x[1], reverse=True)
    label_names = [
        "High-Surplus Growth Micro-Enterprise",
        "Balanced Daily-Turnover Enterprise",
        "Working-Capital Constrained Enterprise",
        "Micro-Scale Starter Enterprise",
        "Capital-Intensive Seasonal Enterprise",
    ]
    cluster_labels = {
        str(cid): label_names[rank] for rank, (cid, _) in enumerate(cluster_margins)
    }

    return save_model_bundle(
        model_name="business_segmentation",
        model_version=version,
        algorithm=f"KMeans(k={best_k})",
        task_type="clustering",
        pipeline=pipeline,
        metrics={"silhouette_score": round(best_sil, 4), "n_clusters": best_k},
        feature_names=cluster_features,
        eda_summary=eda,
        comparison_results=comparison,
        extra={"cluster_labels": cluster_labels},
    )


def predict_business_success_and_segment(features: Dict[str, float]) -> Dict[str, Any]:
    """Run trained success classifier and K-Means segmenter (training on demand if needed)."""
    success_bundle = load_model_bundle("business_success")
    if success_bundle is None:
        train_business_success_model()
        success_bundle = load_model_bundle("business_success")

    seg_bundle = load_model_bundle("business_segmentation")
    if seg_bundle is None:
        train_business_segmentation_model()
        seg_bundle = load_model_bundle("business_segmentation")

    assert success_bundle is not None and seg_bundle is not None
    success_model, success_meta = success_bundle
    seg_model, seg_meta = seg_bundle

    row = pd.DataFrame([{k: float(features.get(k, 0.0)) for k in SUCCESS_FEATURES}])
    prob = float(success_model.predict_proba(row)[0, 1])

    seg_cols = seg_meta["feature_names"]
    seg_row = pd.DataFrame([{k: float(features.get(k, 0.0)) for k in seg_cols}])
    cluster_id = str(int(seg_model.predict(seg_row)[0]))
    segment_name = seg_meta["extra"]["cluster_labels"].get(cluster_id, f"Segment {cluster_id}")

    return {
        "success_probability": round(prob, 4),
        "success_tier": "Strong" if prob >= 0.7 else "Moderate" if prob >= 0.45 else "Needs Strengthening",
        "segment_id": int(cluster_id),
        "segment_label": segment_name,
        "feature_importance": success_meta["extra"].get("feature_importance", {}),
        "model_versions": {
            "business_success": f"{success_meta['algorithm']} ({success_meta['model_version']})",
            "business_segmentation": f"{seg_meta['algorithm']} ({seg_meta['model_version']})",
        },
        "is_synthetic_model": True,
    }
