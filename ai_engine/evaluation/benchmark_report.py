"""Comprehensive ML evaluation benchmark runner across all 6 RuralBiz AI trainable models."""

import json
from pathlib import Path
import time
from typing import Any, Dict

from ai_engine.anomaly_detection.trainer import score_transaction_anomaly
from ai_engine.business_prediction.trainer import predict_business_success_and_segment
from ai_engine.document_intelligence.classifier import (
    classify_document_text,
    train_document_classifier,
)
from ai_engine.evaluation.train_all import ensure_all_models_trained
from ai_engine.financial_forecasting.trainer import forecast_financial_series
from ai_engine.risk_detection.trainer import predict_business_risk


def run_full_ml_benchmark(write_report: bool = True) -> Dict[str, Any]:
    """Evaluate all 6 synthetic ML pipelines and measure single-request inference latency."""
    core_cards = ensure_all_models_trained()
    doc_card = train_document_classifier()
    dedup = {c["model_name"]: c for c in [*core_cards, doc_card]}
    all_cards = list(dedup.values())

    t0 = time.perf_counter()
    predict_business_success_and_segment(
        {
            "initial_investment": 180000,
            "monthly_revenue": 135000,
            "monthly_expenses": 88000,
            "employees": 3,
            "years_numeric": 3.0,
            "digital_upi_share": 0.55,
            "seasonality_index": 1.1,
        }
    )
    forecast_financial_series(
        historical_revenues=[110000, 120000, 130000],
        historical_expenses=[80000, 84000, 88000],
        starting_cash_balance=50000,
        horizon_months=6,
    )
    predict_business_risk(
        monthly_revenue=130000,
        monthly_expenses=88000,
        existing_loans=40000,
        outstanding_payments=15000,
        stability="Moderate",
        market_demand="Steady",
        customer_dependency="Balanced",
        years_numeric=3.0,
    )
    score_transaction_anomaly(
        amount=18500,
        monthly_revenue=130000,
        transaction_type="expense",
        off_hours_flag=0,
        category_avg_amount=15000,
    )
    classify_document_text(
        "Ministry of MSME Udyam Registration Certificate UDYAM-UP-10-0012345"
    )
    inference_suite_ms = round((time.perf_counter() - t0) * 1000, 2)

    report = {
        "is_synthetic_benchmark": True,
        "notice": (
            "All benchmark metrics are measured on held-out splits of clearly labeled synthetic "
            "rural enterprise datasets; never extrapolate as production ground-truth accuracy."
        ),
        "model_count": len(all_cards),
        "inference_suite_ms": inference_suite_ms,
        "models": [
            {
                "model_name": c["model_name"],
                "algorithm": c["algorithm"],
                "task_type": c["task_type"],
                "metrics": c["metrics"],
                "is_synthetic_training_data": True,
            }
            for c in all_cards
        ],
    }

    if write_report:
        out_path = (
            Path(__file__).resolve().parents[1]
            / "model_registry"
            / "artifacts"
            / "benchmark_report.json"
        )
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    return report


if __name__ == "__main__":
    print(json.dumps(run_full_ml_benchmark(write_report=True), indent=2))
