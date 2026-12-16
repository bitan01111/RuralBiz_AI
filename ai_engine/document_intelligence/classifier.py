"""Trainable NLP document-type classifier for Indian rural enterprise documents."""

from typing import Any, Dict, List

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

from ai_engine.data_loaders import load_document_ocr_dataset
from ai_engine.model_registry.store import load_model_bundle, save_model_bundle

DOC_CLASSES = [
    "Business Registration Certificate",
    "PAN-Related Business Documentation",
    "Aadhaar-Related Business Documentation (Masked Only)",
    "Bank Statements",
    "Income Records",
    "FSSAI / Trade License",
]


def build_synthetic_doc_dataset(seed: int = 42) -> pd.DataFrame:
    """Create labeled synthetic document text corpus (is_synthetic=True) for NLP classification."""
    templates: Dict[str, List[str]] = {
        "Business Registration Certificate": [
            "Government of India Ministry of MSME Udyam Registration Certificate Enterprise Name Dairy Unit",
            "Certificate of Micro Enterprise Registration UDYAM-UP-12-0045123 Date of Incorporation",
            "Gram Panchayat Trade Registration Shop Establishment Certificate Retail Kirana Business",
            "MSME Udyam Aadhaar Memorandum Food Processing Enterprise Manufacturing Activity Code",
        ],
        "PAN-Related Business Documentation": [
            "Income Tax Department Government of India Permanent Account Number Card Business Tax PAN",
            "PAN Verification Record Assessee Name Proprietor Tax Deduction Account Reference",
            "Permanent Account Number ABCDE1234F Entity Tax Identification Certificate",
            "e-PAN Card Income Tax Department Proprietorship Business Verification Document",
        ],
        "Aadhaar-Related Business Documentation (Masked Only)": [
            "Unique Identification Authority of India Masked Aadhaar Verification XXXX-XXXX-4321",
            "UIDAI Virtual ID Masked e-Aadhaar Address Proof Resident Consent Verified",
            "Masked Identity Document Last Four Digits 9812 Issued by UIDAI Offline XML",
            "Aadhaar Masked Copy VID Address Confirmation for Rural Enterprise KYC",
        ],
        "Bank Statements": [
            "Statement of Bank Account IFSC SBIN0001234 Opening Balance Closing Balance UPI Credits",
            "Monthly Passbook Ledger Deposits Withdrawals RTGS NEFT Merchant Settlement Summary",
            "Regional Rural Bank Current Account Statement 6 Months Cashflow Transactions",
            "Cooperative Bank Statement Account Holder Debit Credit Balance Summary INR",
        ],
        "Income Records": [
            "Annual Income Certificate Profit and Loss Statement Net Revenue Operating Expenses Surplus",
            "Income Tax Return Acknowledgement ITR-4 Sugam Turnover Presumptive Income Record",
            "Chartered Accountant Certified Turnover and Monthly Income Statement Micro Enterprise",
            "Quarterly Business Revenue Ledger Milk Procurement Sales Income Assessment",
        ],
        "FSSAI / Trade License": [
            "Food Safety and Standards Authority of India FSSAI Registration Certificate Valid Until",
            "State Food Safety License Spice Packaging Dairy Chilling Expiry Date Hygiene Compliance",
            "Municipal Panchayat Commercial Trade License Renewal Date Valid Till",
            "FSSAI Basic Registration Micro Food Processor License Number Validity Expiry",
        ],
    }

    rows = []
    # Expand slight rural domain variations so stratified split has ample signal
    suffixes = [
        "District Barabanki Uttar Pradesh",
        "District Hooghly West Bengal",
        "SHG Cooperative Verified",
        "Rural Micro Enterprise Portal",
        "Issued on 2026-06-15",
        "Applicant Verified Record",
    ]
    for label, samples in templates.items():
        for s in samples:
            for suf in suffixes:
                rows.append({"text": f"{s} {suf}", "label": label})

    return pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)


def train_document_classifier(version: str = "v1.0.0") -> Dict[str, Any]:
    """Compare TF-IDF + LogisticRegression vs MultinomialNB on held-out split."""
    df = load_document_ocr_dataset()
    if df is None:
        df = build_synthetic_doc_dataset()
    X_train, X_test, y_train, y_test = train_test_split(
        df["text"], df["label"], test_size=0.25, random_state=42, stratify=df["label"]
    )

    candidates = {
        "Tfidf_LogisticRegression": Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=2000)),
                ("clf", LogisticRegression(max_iter=1000, random_state=42)),
            ]
        ),
        "Tfidf_MultinomialNB": Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=2000)),
                ("clf", MultinomialNB(alpha=0.5)),
            ]
        ),
    }

    comparison: List[Dict[str, Any]] = []
    best_name = ""
    best_model: Any = None
    best_metrics: Dict[str, float] = {}
    best_f1 = -1.0

    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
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
        }
        comparison.append({"algorithm": name, **metrics})
        if metrics["f1_macro"] > best_f1:
            best_f1 = metrics["f1_macro"]
            best_name = name
            best_model = pipe
            best_metrics = metrics

    eda = {
        "row_count": int(len(df)),
        "class_distribution": df["label"].value_counts().to_dict(),
        "is_synthetic_training_data": True,
    }

    return save_model_bundle(
        model_name="document_classifier",
        model_version=version,
        algorithm=best_name,
        task_type="nlp_document_classification",
        pipeline=best_model,
        metrics=best_metrics,
        feature_names=["tfidf_unigrams_bigrams"],
        eda_summary=eda,
        comparison_results=comparison,
    )


def classify_document_text(text: str, fallback_doc_type: str = "") -> Dict[str, Any]:
    """Classify extracted document text with confidence score."""
    cleaned = (text or "").strip()
    if len(cleaned) < 8:
        return {
            "predicted_doc_type": fallback_doc_type or "Other Supporting Document",
            "confidence": 0.0,
            "model_version": "rule-fallback (insufficient OCR text)",
            "is_synthetic_model": True,
        }

    bundle = load_model_bundle("document_classifier")
    if bundle is None:
        train_document_classifier()
        bundle = load_model_bundle("document_classifier")
    assert bundle is not None
    pipe, meta = bundle

    probs = pipe.predict_proba([cleaned])[0]
    classes = list(pipe.classes_)
    best_idx = int(probs.argmax())
    return {
        "predicted_doc_type": str(classes[best_idx]),
        "confidence": round(float(probs[best_idx]), 4),
        "model_version": f"{meta['algorithm']} ({meta['model_version']})",
        "is_synthetic_model": True,
    }
