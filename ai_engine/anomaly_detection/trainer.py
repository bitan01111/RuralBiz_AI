"""Trainable Isolation Forest transaction anomaly detection pipeline."""

from typing import Any, Dict

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ai_engine.data_loaders import load_transactions_anomaly_dataset
from ai_engine.model_registry.store import (
    compute_eda_summary,
    load_model_bundle,
    save_model_bundle,
)

ANOMALY_FEATURES = [
    "amount",
    "amount_to_monthly_rev_ratio",
    "is_expense",
    "off_hours_flag",
    "category_zscore",
]


def build_synthetic_transaction_dataset(n_samples: int = 800, seed: int = 42) -> pd.DataFrame:
    """Generate synthetic rural business transactions with injected anomalies (is_synthetic=True)."""
    rng = np.random.default_rng(seed)
    n_anom = int(n_samples * 0.06)
    n_norm = n_samples - n_anom

    norm_amount = rng.lognormal(mean=8.9, sigma=0.72, size=n_norm)
    norm_ratio = np.clip(norm_amount / 120000.0, 0.01, 0.30)
    norm_expense = rng.binomial(1, 0.55, size=n_norm)
    norm_off_hours = rng.binomial(1, 0.05, size=n_norm)
    norm_z = rng.normal(0.0, 0.85, size=n_norm)

    anom_amount = rng.uniform(55000, 195000, size=n_anom)
    anom_ratio = np.clip(anom_amount / 100000.0, 0.45, 2.2)
    anom_expense = np.ones(n_anom, dtype=int)
    anom_off_hours = rng.binomial(1, 0.72, size=n_anom)
    anom_z = rng.uniform(2.8, 5.5, size=n_anom)

    df = pd.DataFrame(
        {
            "amount": np.round(np.concatenate([norm_amount, anom_amount]), 2),
            "amount_to_monthly_rev_ratio": np.round(np.concatenate([norm_ratio, anom_ratio]), 4),
            "is_expense": np.concatenate([norm_expense, anom_expense]),
            "off_hours_flag": np.concatenate([norm_off_hours, anom_off_hours]),
            "category_zscore": np.round(np.concatenate([norm_z, anom_z]), 3),
            "is_anomaly": np.concatenate([np.zeros(n_norm, dtype=int), np.ones(n_anom, dtype=int)]),
        }
    )
    return df.sample(frac=1.0, random_state=seed).reset_index(drop=True)


def train_anomaly_detection_model(version: str = "v1.0.0") -> Dict[str, Any]:
    """Train IsolationForest on normal baseline and evaluate on labeled held-out split."""
    df = load_transactions_anomaly_dataset()
    if df is None:
        df = build_synthetic_transaction_dataset()
    eda = compute_eda_summary(df, target_col="is_anomaly")

    train_df, test_df = train_test_split(
        df, test_size=0.25, random_state=42, stratify=df["is_anomaly"]
    )
    X_train_norm = train_df[train_df["is_anomaly"] == 0][ANOMALY_FEATURES]
    X_test = test_df[ANOMALY_FEATURES]
    y_test = test_df["is_anomaly"]

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("iforest", IsolationForest(n_estimators=150, contamination=0.05, random_state=42)),
        ]
    )
    pipeline.fit(X_train_norm)

    raw_preds = pipeline.predict(X_test)  # -1 = anomaly, 1 = normal
    y_pred = np.where(raw_preds == -1, 1, 0)

    metrics = {
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
    }

    return save_model_bundle(
        model_name="anomaly_detection",
        model_version=version,
        algorithm="IsolationForest",
        task_type="anomaly_detection",
        pipeline=pipeline,
        metrics=metrics,
        feature_names=ANOMALY_FEATURES,
        eda_summary=eda,
        comparison_results=[{"algorithm": "IsolationForest", **metrics}],
    )


def score_transaction_anomaly(
    *,
    amount: float,
    monthly_revenue: float,
    transaction_type: str,
    off_hours_flag: int = 0,
    category_avg_amount: float = 8000.0,
) -> Dict[str, Any]:
    """Score a single transaction for anomalous magnitude or behavioral deviation."""
    bundle = load_model_bundle("anomaly_detection")
    if bundle is None:
        train_anomaly_detection_model()
        bundle = load_model_bundle("anomaly_detection")
    assert bundle is not None
    pipeline, meta = bundle

    safe_rev = max(10000.0, float(monthly_revenue))
    ratio = float(amount) / safe_rev
    zscore = (float(amount) - float(category_avg_amount)) / max(2000.0, float(category_avg_amount) * 0.45)

    row = pd.DataFrame(
        [
            {
                "amount": float(amount),
                "amount_to_monthly_rev_ratio": ratio,
                "is_expense": 1 if transaction_type == "expense" else 0,
                "off_hours_flag": int(off_hours_flag),
                "category_zscore": zscore,
            }
        ]
    )

    pred = int(pipeline.predict(row)[0])  # -1 = anomaly
    decision_val = float(pipeline.decision_function(row)[0])
    # Convert decision_function (lower = more anomalous) into 0-1 anomaly risk score
    anomaly_score = round(float(np.clip(0.5 - decision_val * 1.8, 0.01, 0.99)), 4)
    is_anomaly = pred == -1 or ratio >= 0.55

    reasons = []
    if ratio >= 0.40:
        reasons.append(f"Transaction is {round(ratio * 100, 1)}% of monthly revenue")
    if zscore >= 2.5:
        reasons.append("Significantly above category typical ticket size")
    if off_hours_flag:
        reasons.append("Recorded outside normal business hours")
    if is_anomaly and not reasons:
        reasons.append("Multivariate outlier relative to baseline transaction distribution")

    return {
        "is_anomaly": bool(is_anomaly),
        "anomaly_score": anomaly_score,
        "anomaly_reason": "; ".join(reasons) if reasons else "Within normal baseline pattern",
        "model_version": f"{meta['algorithm']} ({meta['model_version']})",
        "is_synthetic_model": True,
    }
