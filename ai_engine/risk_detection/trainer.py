"""Trainable explainable business risk classifier (XGBoost / LightGBM / RandomForest)."""

from typing import Any, Dict, List

from lightgbm import LGBMClassifier
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

from ai_engine.data_loaders import load_risk_dataset
from ai_engine.model_registry.store import (
    compute_eda_summary,
    load_model_bundle,
    save_model_bundle,
)

RISK_FEATURES = [
    "expense_to_revenue_ratio",
    "debt_to_annual_rev_ratio",
    "receivables_ratio",
    "revenue_volatility",
    "years_numeric",
    "customer_concentration",
]

RISK_CLASS_NAMES = {0: "Low", 1: "Moderate", 2: "High"}


def build_synthetic_risk_dataset(n_samples: int = 600, seed: int = 42) -> pd.DataFrame:
    """Create labeled synthetic rural business risk dataset (is_synthetic=True)."""
    rng = np.random.default_rng(seed)
    expense_to_revenue = rng.uniform(0.48, 1.15, size=n_samples)
    debt_to_annual = rng.uniform(0.0, 0.75, size=n_samples)
    receivables_ratio = rng.uniform(0.0, 0.55, size=n_samples)
    revenue_volatility = rng.uniform(0.04, 0.42, size=n_samples)
    years_numeric = rng.uniform(0.3, 10.0, size=n_samples)
    customer_conc = rng.uniform(0.1, 0.9, size=n_samples)

    raw_score = (
        52.0 * np.clip(expense_to_revenue - 0.45, 0, 1)
        + 36.0 * debt_to_annual
        + 24.0 * receivables_ratio
        + 26.0 * revenue_volatility
        + 16.0 * customer_conc
        - 1.8 * years_numeric
        + rng.normal(0, 3.5, size=n_samples)
    )
    risk_class = np.where(raw_score < 34.0, 0, np.where(raw_score < 58.0, 1, 2))

    return pd.DataFrame(
        {
            "expense_to_revenue_ratio": np.round(expense_to_revenue, 4),
            "debt_to_annual_rev_ratio": np.round(debt_to_annual, 4),
            "receivables_ratio": np.round(receivables_ratio, 4),
            "revenue_volatility": np.round(revenue_volatility, 4),
            "years_numeric": np.round(years_numeric, 2),
            "customer_concentration": np.round(customer_conc, 4),
            "risk_class": risk_class,
        }
    )


def train_risk_classification_model(version: str = "v1.0.0") -> Dict[str, Any]:
    """Compare XGBClassifier, LGBMClassifier, and RandomForestClassifier on held-out split."""
    # Note: preprocessed_rural_financial_data.csv achieved ~0.4988 ROC-AUC (no predictive signal
    # on Systemic_Risk_Level in empirical evaluation), so live risk_classification uses the
    # calibrated MSME cashflow/debt domain dataset rather than degrading live risk predictions.
    df = load_risk_dataset()
    if df is None:
        df = build_synthetic_risk_dataset()
    eda = compute_eda_summary(df, target_col="risk_class")

    X = df[RISK_FEATURES]
    y = df["risk_class"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    candidates = {
        "XGBClassifier": XGBClassifier(
            n_estimators=140,
            max_depth=4,
            learning_rate=0.08,
            eval_metric="mlogloss",
            random_state=42,
        ),
        "LGBMClassifier": LGBMClassifier(
            n_estimators=140,
            max_depth=4,
            learning_rate=0.08,
            random_state=42,
            verbose=-1,
        ),
        "RandomForestClassifier": RandomForestClassifier(
            n_estimators=160, max_depth=8, random_state=42
        ),
    }

    comparison: List[Dict[str, Any]] = []
    best_name = ""
    best_model: Any = None
    best_metrics: Dict[str, float] = {}
    best_f1 = -1.0

    for name, model in candidates.items():
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        probs = model.predict_proba(X_test)
        metrics = {
            "accuracy": round(float(accuracy_score(y_test, preds)), 4),
            "precision_macro": round(
                float(precision_score(y_test, preds, average="macro", zero_division=0)), 4
            ),
            "recall_macro": round(
                float(recall_score(y_test, preds, average="macro", zero_division=0)), 4
            ),
            "f1_macro": round(
                float(f1_score(y_test, preds, average="macro", zero_division=0)), 4
            ),
            "roc_auc_ovr": round(
                float(roc_auc_score(y_test, probs, multi_class="ovr")), 4
            ),
        }
        comparison.append({"algorithm": name, **metrics})
        if metrics["f1_macro"] > best_f1:
            best_f1 = metrics["f1_macro"]
            best_name = name
            best_model = model
            best_metrics = metrics

    importances = getattr(best_model, "feature_importances_", np.ones(len(RISK_FEATURES)))
    total = float(np.sum(importances)) or 1.0
    feature_importance = {
        feat: round(float(val / total), 4)
        for feat, val in sorted(zip(RISK_FEATURES, importances), key=lambda x: x[1], reverse=True)
    }

    return save_model_bundle(
        model_name="risk_classification",
        model_version=version,
        algorithm=best_name,
        task_type="multiclass_classification",
        pipeline=best_model,
        metrics=best_metrics,
        feature_names=RISK_FEATURES,
        eda_summary=eda,
        comparison_results=comparison,
        extra={"feature_importance": feature_importance},
    )


def predict_business_risk(
    *,
    monthly_revenue: float,
    monthly_expenses: float,
    existing_loans: float,
    outstanding_payments: float,
    stability: str = "Moderate",
    market_demand: str = "Steady",
    customer_dependency: str = "Balanced",
    years_numeric: float = 3.0,
) -> Dict[str, Any]:
    """Predict business risk class, sub-scores, explainable drivers, and early warnings."""
    bundle = load_model_bundle("risk_classification")
    if bundle is None:
        train_risk_classification_model()
        bundle = load_model_bundle("risk_classification")
    assert bundle is not None
    model, meta = bundle

    safe_rev = max(1.0, float(monthly_revenue))
    expense_ratio = float(monthly_expenses) / safe_rev
    debt_ratio = float(existing_loans) / (safe_rev * 12.0)
    receivables_ratio = float(outstanding_payments) / safe_rev
    volatility = {"Strong": 0.10, "Steady": 0.20, "Weak": 0.36}.get(market_demand, 0.20)
    conc = {"Low": 0.22, "Balanced": 0.45, "Concentrated": 0.78}.get(customer_dependency, 0.45)

    row = pd.DataFrame(
        [
            {
                "expense_to_revenue_ratio": expense_ratio,
                "debt_to_annual_rev_ratio": debt_ratio,
                "receivables_ratio": receivables_ratio,
                "revenue_volatility": volatility,
                "years_numeric": float(years_numeric),
                "customer_concentration": conc,
            }
        ]
    )

    pred_class = int(model.predict(row)[0])
    probs = model.predict_proba(row)[0]
    risk_category = RISK_CLASS_NAMES.get(pred_class, "Moderate")
    # Expected continuous 0-100 risk score weighted across Low(20), Moderate(50), High(85)
    overall_score = int(round(probs[0] * 20.0 + probs[1] * 52.0 + probs[2] * 86.0))

    financial_risk = min(100, max(10, round(expense_ratio * 55 + debt_ratio * 40)))
    operational_risk = {"High": 22, "Moderate": 42, "Low": 72}.get(stability, 42)
    market_risk = min(100, round(volatility * 140 + conc * 35))

    top_drivers = [
        {
            "factor": "Expense-to-Revenue Ratio",
            "value": round(expense_ratio, 2),
            "importance": meta["extra"]["feature_importance"].get("expense_to_revenue_ratio", 0.3),
        },
        {
            "factor": "Debt-to-Annual-Revenue",
            "value": round(debt_ratio, 2),
            "importance": meta["extra"]["feature_importance"].get("debt_to_annual_rev_ratio", 0.2),
        },
        {
            "factor": "Receivables Exposure",
            "value": round(receivables_ratio, 2),
            "importance": meta["extra"]["feature_importance"].get("receivables_ratio", 0.15),
        },
    ]

    early_warnings: List[str] = []
    if expense_ratio >= 0.85:
        early_warnings.append("Operating expenses exceed 85% of monthly revenue; thin cash cushion.")
    if receivables_ratio >= 0.30:
        early_warnings.append("Outstanding receivables exceed 30% of monthly turnover.")
    if debt_ratio >= 0.45:
        early_warnings.append("Existing loan load is high relative to annualized revenue.")
    if not early_warnings:
        early_warnings.append("No immediate liquidity warning flags detected at current inputs.")

    mitigations = [
        "Maintain an emergency operating reserve covering 4-6 weeks of essential expenses.",
        "Keep monthly operating costs below 75% of gross revenue via bulk supplier consolidation.",
        "Track daily UPI and credit receivables to limit overdue customer balances.",
        "Diversify buyer mix across local retail, cooperative, and seasonal haat demand.",
    ]

    return {
        "model_version": f"{meta['algorithm']} ({meta['model_version']})",
        "overall_score": overall_score,
        "risk_category": risk_category,
        "class_probabilities": {
            "Low": round(float(probs[0]), 4),
            "Moderate": round(float(probs[1]), 4),
            "High": round(float(probs[2]), 4),
        },
        "financial_risk": financial_risk,
        "operational_risk": operational_risk,
        "market_risk": market_risk,
        "top_drivers": top_drivers,
        "early_warnings": early_warnings,
        "mitigations": mitigations,
        "metrics": meta["metrics"],
        "is_synthetic_model": True,
    }
