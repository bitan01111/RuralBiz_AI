# AI / ML Engineering & Evaluation Standards

1. **No Fabricated Metrics**: All evaluation metrics (MAE, RMSE, R², Precision, Recall, F1, ROC-AUC, Silhouette) must come from real runs on held-out test splits.
2. **Explicit Synthetic Labeling**: Any synthetic or benchmark dataset used before live production data accumulates must be explicitly tagged `is_synthetic=True` in dataset metadata, API responses, and UI badges.
3. **Standardized Pipeline**:
   - Dataset preparation & schema validation
   - Exploratory Data Analysis (EDA) summary artifact
   - Preprocessing & feature engineering pipeline (`scikit-learn` ColumnTransformer / Pipeline)
   - Algorithm comparison across multiple baselines
   - Cross-validation & held-out test evaluation
   - Explainability (SHAP / feature importances / rule attributions)
   - MLflow experiment tracking & versioned artifact registry (`ai_engine/model_registry/`)
4. **RAG Grounding**: Every scheme answer must cite retrieved chunks with `source_title`, `issuing_authority`, `official_url`, and `last_verified_date`. Eligibility is never guaranteed.
