"""Unified training & evaluation pipeline for all RuralBiz AI Phase 4 ML models."""

from typing import Any, Dict, List

from ai_engine.anomaly_detection.trainer import train_anomaly_detection_model
from ai_engine.business_prediction.trainer import (
    train_business_segmentation_model,
    train_business_success_model,
)
from ai_engine.financial_forecasting.trainer import train_financial_forecast_model
from ai_engine.model_registry.store import list_model_cards, load_model_bundle
from ai_engine.risk_detection.trainer import train_risk_classification_model


def train_all_models(version: str = "v1.0.0") -> List[Dict[str, Any]]:
    """Execute EDA, algorithm comparison, held-out evaluation, and artifact registration."""
    return [
        train_business_success_model(version=version),
        train_business_segmentation_model(version=version),
        train_financial_forecast_model(version=version),
        train_risk_classification_model(version=version),
        train_anomaly_detection_model(version=version),
    ]


def ensure_all_models_trained() -> List[Dict[str, Any]]:
    """Train missing models if registry artifacts or serialized .joblib bundles do not yet exist."""
    expected = {
        "business_success",
        "business_segmentation",
        "financial_forecasting",
        "risk_classification",
        "anomaly_detection",
    }
    if all(load_model_bundle(name) is not None for name in expected):
        cards = list_model_cards()
        return [c for c in cards if c["model_name"] in expected]
    return train_all_models()
