"""Centralized loader for private team datasets under RuralBliz_AI/private_datasets/."""

from functools import lru_cache
import math
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

import numpy as np
import pandas as pd


def get_private_datasets_dir() -> Path:
    custom = os.getenv("RURALBIZ_PRIVATE_DATA_DIR", "").strip()
    if custom:
        return Path(custom)
    return Path(__file__).resolve().parents[1] / "private_datasets"


def _load_csv_if_valid(rel_path: str, required_cols: Sequence[str]) -> Optional[pd.DataFrame]:
    """Load a CSV from private_datasets/ if it exists and contains all required columns."""
    csv_path = get_private_datasets_dir() / rel_path
    if not csv_path.exists():
        return None
    df = pd.read_csv(csv_path)
    if not set(required_cols).issubset(df.columns):
        return None
    return df


def load_repayment_behavior_dataset() -> Optional[pd.DataFrame]:
    """Load rural_financial_resource_allocation.csv (1,600 rows) for rural loan repayment modeling."""
    return _load_csv_if_valid(
        "rural_financial_resource/rural_financial_resource_allocation.csv",
        ["Repayment_Behavior"],
    )


def load_business_enterprises_dataset() -> Optional[pd.DataFrame]:
    """Load rural_msme_enterprises.csv for business success and segmentation training."""
    return _load_csv_if_valid(
        "business_prediction/rural_msme_enterprises.csv",
        [
            "initial_investment",
            "monthly_revenue",
            "monthly_expenses",
            "employees",
            "years_numeric",
            "digital_upi_share",
            "seasonality_index",
            "success",
        ],
    )


def load_risk_dataset() -> Optional[pd.DataFrame]:
    """Load rural_msme_risk.csv for 3-class MSME financial risk classification."""
    return _load_csv_if_valid(
        "risk_detection/rural_msme_risk.csv",
        [
            "expense_to_revenue_ratio",
            "debt_to_annual_rev_ratio",
            "receivables_ratio",
            "revenue_volatility",
            "years_numeric",
            "customer_concentration",
            "risk_class",
        ],
    )


def load_financial_timeseries_dataset() -> Optional[pd.DataFrame]:
    """Load rural_msme_monthly_timeseries.csv and construct lag features for forecasting."""
    raw = _load_csv_if_valid(
        "financial_forecasting/rural_msme_monthly_timeseries.csv",
        ["enterprise_id", "month_idx", "monthly_revenue"],
    )
    if raw is None or raw.empty:
        return None

    lag_rows: List[Dict[str, float]] = []
    for _, grp in raw.sort_values("month_idx").groupby("enterprise_id", sort=False):
        vals = grp["monthly_revenue"].astype(float).tolist()
        months = grp["month_idx"].astype(int).tolist()
        if len(vals) < 4:
            continue
        for t in range(3, len(vals)):
            m_idx = months[t] % 12
            lag_rows.append(
                {
                    "lag_1": vals[t - 1],
                    "lag_2": vals[t - 2],
                    "lag_3": vals[t - 3],
                    "rolling_mean_3": float(np.mean(vals[t - 3 : t])),
                    "month_sin": math.sin(2.0 * math.pi * (m_idx / 12.0)),
                    "month_cos": math.cos(2.0 * math.pi * (m_idx / 12.0)),
                    "target_next": vals[t],
                    "time_idx": float(months[t]),
                }
            )
    return pd.DataFrame(lag_rows) if lag_rows else None


def load_transactions_anomaly_dataset() -> Optional[pd.DataFrame]:
    """Load rural_msme_transactions.csv for transaction anomaly detection."""
    return _load_csv_if_valid(
        "anomaly_detection/rural_msme_transactions.csv",
        [
            "amount",
            "amount_to_monthly_rev_ratio",
            "is_expense",
            "off_hours_flag",
            "category_zscore",
            "is_anomaly",
        ],
    )


def load_document_ocr_dataset() -> Optional[pd.DataFrame]:
    """Load rural_msme_documents.csv for Indian MSME OCR document classification."""
    return _load_csv_if_valid(
        "document_intelligence/rural_msme_documents.csv",
        ["text", "label"],
    )


def load_filtered_schemes_dataset() -> Optional[pd.DataFrame]:
    """Load curated Indian rural/MSME government schemes extracted from updated_data.csv."""
    return _load_csv_if_valid(
        "schemes/rural_msme_schemes_filtered.csv",
        ["scheme_name", "slug", "details", "benefits", "eligibility", "level", "schemeCategory"],
    )


def load_multilingual_intents_dataset() -> Optional[pd.DataFrame]:
    """Load EN/HI/BN rural assistant intent routing dataset if present."""
    return _load_csv_if_valid(
        "multilingual/rural_assistant_intents.csv",
        ["text", "intent"],
    )


@lru_cache(maxsize=1)
def _load_district_demand_df() -> Optional[pd.DataFrame]:
    return _load_csv_if_valid(
        "demand_prediction/district_msme_demand_index.csv",
        ["state", "district", "dairy_demand_idx", "retail_agri_demand_idx", "food_processing_demand_idx"],
    )


def lookup_district_demand_profile(state: str, district: str) -> Optional[Dict[str, float]]:
    """Return calibrated district-level sector demand indices from private_datasets/ if mounted."""
    df = _load_district_demand_df()
    if df is None or df.empty:
        return None
    dist_low = (district or "").strip().lower()
    st_low = (state or "").strip().lower()
    sub = df[df["district"].astype(str).str.lower() == dist_low]
    if sub.empty and st_low:
        sub = df[df["state"].astype(str).str.lower() == st_low]
    if sub.empty:
        return None
    return {
        "dairy": round(float(sub["dairy_demand_idx"].mean()), 1),
        "retail": round(float(sub["retail_agri_demand_idx"].mean()), 1),
        "food": round(float(sub["food_processing_demand_idx"].mean()), 1),
        "equipment": round(float(sub["equipment_rental_demand_idx"].mean()), 1),
        "artisan": round(float(sub["artisan_demand_idx"].mean()), 1),
    }


@lru_cache(maxsize=1)
def _load_weather_district_index() -> Optional[pd.DataFrame]:
    csv_path = (
        get_private_datasets_dir()
        / "weather_historical"
        / "Custom_Crops_yield_Historical_Dataset.csv"
    )
    if not csv_path.exists():
        return None
    cols = ["State Name", "Dist Name", "Crop", "Yield_kg_per_ha", "Temperature_C", "Rainfall_mm"]
    return pd.read_csv(csv_path, usecols=cols)


@lru_cache(maxsize=1)
def _load_state_crop_fallback_index() -> Optional[pd.DataFrame]:
    return _load_csv_if_valid(
        "weather_historical/crop_yield.csv",
        ["state", "crop", "yield"],
    )


def lookup_district_crop_weather(state: str, district: str) -> Optional[Dict[str, Any]]:
    """Return real historical crop, yield, temperature & rainfall context for an Indian district/state."""
    df = _load_weather_district_index()
    st_low = (state or "").strip().lower()
    dist_low = (district or "").strip().lower()

    if df is not None and not df.empty:
        sub = df[df["Dist Name"].astype(str).str.lower() == dist_low]
        scope = "district"
        if sub.empty and st_low:
            sub = df[df["State Name"].astype(str).str.lower() == st_low]
            scope = "state"
        if not sub.empty:
            top_crops = (
                sub.groupby("Crop")["Yield_kg_per_ha"]
                .mean()
                .sort_values(ascending=False)
                .head(3)
                .round(1)
                .to_dict()
            )
            return {
                "match_scope": scope,
                "records_matched": int(len(sub)),
                "top_crops_avg_yield_kg_ha": top_crops,
                "avg_rainfall_mm": round(float(sub["Rainfall_mm"].mean()), 1),
                "avg_temperature_c": round(float(sub["Temperature_C"].mean()), 1),
                "source_dataset": "private_datasets/weather_historical/Custom_Crops_yield_Historical_Dataset.csv",
            }

    # State-level fallback covering 30 states and 55 crops from crop_yield.csv
    fb = _load_state_crop_fallback_index()
    if fb is None or fb.empty or not st_low:
        return None
    sub_fb = fb[fb["state"].astype(str).str.strip().str.lower() == st_low]
    if sub_fb.empty:
        return None
    top_crops_fb = (
        sub_fb.groupby("crop")["yield"]
        .mean()
        .sort_values(ascending=False)
        .head(3)
        .round(2)
        .to_dict()
    )
    return {
        "match_scope": "state_fallback",
        "records_matched": int(len(sub_fb)),
        "top_crops_avg_yield_kg_ha": top_crops_fb,
        "avg_rainfall_mm": None,
        "avg_temperature_c": None,
        "source_dataset": "private_datasets/weather_historical/crop_yield.csv",
    }
