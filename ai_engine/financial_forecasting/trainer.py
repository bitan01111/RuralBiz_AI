"""Trainable time-series financial forecasting model with cash shortage detection."""

import math
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor

from ai_engine.data_loaders import load_financial_timeseries_dataset
from ai_engine.model_registry.store import (
    compute_eda_summary,
    load_model_bundle,
    save_model_bundle,
)

FORECAST_FEATURES = [
    "lag_1",
    "lag_2",
    "lag_3",
    "rolling_mean_3",
    "month_sin",
    "month_cos",
]


def build_synthetic_timeseries_dataset(n_series: int = 36, months: int = 24, seed: int = 42) -> pd.DataFrame:
    """Create multi-enterprise synthetic monthly revenue/expense series (is_synthetic=True)."""
    rng = np.random.default_rng(seed)
    rows: List[Dict[str, float]] = []

    for _ in range(n_series):
        base = rng.uniform(55000, 220000)
        trend = rng.uniform(0.004, 0.022)
        amp = rng.uniform(0.06, 0.16)
        series_vals: List[float] = []
        for t in range(months):
            seasonal = 1.0 + amp * math.sin(2 * math.pi * ((t % 12) / 12.0))
            val = base * ((1.0 + trend) ** t) * seasonal * rng.uniform(0.96, 1.04)
            series_vals.append(val)

        for t in range(3, months):
            m = t % 12
            rows.append(
                {
                    "lag_1": series_vals[t - 1],
                    "lag_2": series_vals[t - 2],
                    "lag_3": series_vals[t - 3],
                    "rolling_mean_3": float(np.mean(series_vals[t - 3 : t])),
                    "month_sin": math.sin(2 * math.pi * (m / 12.0)),
                    "month_cos": math.cos(2 * math.pi * (m / 12.0)),
                    "target_next": series_vals[t],
                    "time_idx": float(t),
                }
            )

    return pd.DataFrame(rows)


def train_financial_forecast_model(version: str = "v1.0.0") -> Dict[str, Any]:
    """Compare Ridge, GradientBoosting, and XGBRegressor on temporal held-out split."""
    df = load_financial_timeseries_dataset()
    if df is None:
        df = build_synthetic_timeseries_dataset()
    eda = compute_eda_summary(df, target_col="target_next")

    # Temporal split: earlier months train, final 4 months held-out test
    train_df = df[df["time_idx"] < 20]
    test_df = df[df["time_idx"] >= 20]

    X_train, y_train = train_df[FORECAST_FEATURES], train_df["target_next"]
    X_test, y_test = test_df[FORECAST_FEATURES], test_df["target_next"]

    candidates = {
        "Ridge": Pipeline([("scaler", StandardScaler()), ("reg", Ridge(alpha=1.0))]),
        "GradientBoostingRegressor": GradientBoostingRegressor(
            n_estimators=140, max_depth=3, learning_rate=0.06, random_state=42
        ),
        "XGBRegressor": XGBRegressor(
            n_estimators=140, max_depth=4, learning_rate=0.06, random_state=42
        ),
    }

    comparison: List[Dict[str, Any]] = []
    best_name = ""
    best_model: Any = None
    best_metrics: Dict[str, float] = {}
    best_rmse = float("inf")

    for name, model in candidates.items():
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(root_mean_squared_error(y_test, preds))
        r2 = float(r2_score(y_test, preds))
        metrics = {
            "mae": round(mae, 2),
            "rmse": round(rmse, 2),
            "r2": round(r2, 4),
        }
        comparison.append({"algorithm": name, **metrics})
        if rmse < best_rmse:
            best_rmse = rmse
            best_name = name
            best_model = model
            best_metrics = metrics

    return save_model_bundle(
        model_name="financial_forecasting",
        model_version=version,
        algorithm=best_name,
        task_type="time_series_regression",
        pipeline=best_model,
        metrics=best_metrics,
        feature_names=FORECAST_FEATURES,
        eda_summary=eda,
        comparison_results=comparison,
    )


def forecast_financial_series(
    *,
    historical_revenues: List[float],
    historical_expenses: List[float],
    starting_cash_balance: float,
    horizon_months: int = 6,
    start_month_index: int = 0,
) -> Dict[str, Any]:
    """Forecast revenue, expenses, profit, cash balance, and detect cash shortages."""
    bundle = load_model_bundle("financial_forecasting")
    if bundle is None:
        train_financial_forecast_model()
        bundle = load_model_bundle("financial_forecasting")
    assert bundle is not None
    model, meta = bundle

    rev_buf = [max(0.0, float(v)) for v in historical_revenues[-6:]]
    exp_buf = [max(0.0, float(v)) for v in historical_expenses[-6:]]
    while len(rev_buf) < 3:
        rev_buf.insert(0, rev_buf[0] if rev_buf else 100000.0)
    while len(exp_buf) < 3:
        exp_buf.insert(0, exp_buf[0] if exp_buf else 75000.0)

    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    cash = float(starting_cash_balance)
    predicted_series: List[Dict[str, Any]] = []
    shortage_months: List[str] = []

    for step in range(1, horizon_months + 1):
        m_idx = (start_month_index + step) % 12
        rev_row = pd.DataFrame(
            [
                {
                    "lag_1": rev_buf[-1],
                    "lag_2": rev_buf[-2],
                    "lag_3": rev_buf[-3],
                    "rolling_mean_3": float(np.mean(rev_buf[-3:])),
                    "month_sin": math.sin(2 * math.pi * (m_idx / 12.0)),
                    "month_cos": math.cos(2 * math.pi * (m_idx / 12.0)),
                }
            ]
        )
        exp_row = pd.DataFrame(
            [
                {
                    "lag_1": exp_buf[-1],
                    "lag_2": exp_buf[-2],
                    "lag_3": exp_buf[-3],
                    "rolling_mean_3": float(np.mean(exp_buf[-3:])),
                    "month_sin": math.sin(2 * math.pi * (m_idx / 12.0)),
                    "month_cos": math.cos(2 * math.pi * (m_idx / 12.0)),
                }
            ]
        )

        pred_rev = max(0.0, round(float(model.predict(rev_row)[0]), 2))
        pred_exp = max(0.0, round(float(model.predict(exp_row)[0]), 2))
        pred_profit = round(pred_rev - pred_exp, 2)
        cash = round(cash + pred_profit, 2)
        label = month_names[m_idx]

        # Flag cash shortage if ending cash drops below zero or below 40% of monthly expense needs
        shortage_risk = cash < max(0.0, pred_exp * 0.4)
        if shortage_risk:
            shortage_months.append(label)

        predicted_series.append(
            {
                "month": label,
                "predicted_revenue": pred_rev,
                "predicted_expenses": pred_exp,
                "predicted_profit": pred_profit,
                "projected_cash_balance": cash,
                "cash_shortage_risk": shortage_risk,
            }
        )
        rev_buf.append(pred_rev)
        exp_buf.append(pred_exp)

    return {
        "model_version": f"{meta['algorithm']} ({meta['model_version']})",
        "horizon_months": horizon_months,
        "predicted_series": predicted_series,
        "cash_shortage_alert": len(shortage_months) > 0,
        "shortage_months": shortage_months,
        "metrics": meta["metrics"],
        "is_synthetic_model": True,
    }
