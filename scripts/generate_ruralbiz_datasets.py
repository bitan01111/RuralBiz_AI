"""Generate rural-calibrated synthetic ML datasets and curate real scheme data into private_datasets/."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
import re
from typing import Dict, List

import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[1]
PRIVATE_DIR = REPO_ROOT / "private_datasets"


@dataclass(frozen=True)
class SectorPersona:
    name: str
    invest_range: tuple[float, float]
    rev_range: tuple[float, float]
    exp_ratio_range: tuple[float, float]
    employees_range: tuple[int, int]
    upi_range: tuple[float, float]
    seasonality_range: tuple[float, float]
    festival_boost: float
    monsoon_dip: float


SECTOR_PERSONAS: List[SectorPersona] = [
    SectorPersona("Rural Kirana & Agri-Input", (75_000, 220_000), (55_000, 240_000), (0.68, 0.96), (1, 4), (0.28, 0.82), (0.85, 1.25), 0.16, 0.06),
    SectorPersona("Dairy & Milk Chilling", (110_000, 320_000), (65_000, 280_000), (0.62, 0.92), (2, 7), (0.22, 0.72), (0.82, 1.18), 0.10, 0.03),
    SectorPersona("Spice & Food Processing", (95_000, 340_000), (50_000, 260_000), (0.58, 0.95), (2, 10), (0.18, 0.68), (0.78, 1.32), 0.18, 0.08),
    SectorPersona("Agri-Equipment Rental", (140_000, 450_000), (45_000, 250_000), (0.52, 0.98), (1, 6), (0.12, 0.58), (0.70, 1.42), 0.14, 0.16),
    SectorPersona("Artisan & Bamboo Craft", (40_000, 160_000), (35_000, 150_000), (0.56, 0.94), (1, 8), (0.15, 0.65), (0.75, 1.35), 0.22, 0.10),
    SectorPersona("Rural Tailoring & Repair", (40_000, 140_000), (35_000, 145_000), (0.54, 0.91), (1, 5), (0.25, 0.78), (0.80, 1.28), 0.20, 0.07),
]

INDIAN_STATES = [
    "Uttar Pradesh", "Bihar", "West Bengal", "Madhya Pradesh", "Odisha",
    "Jharkhand", "Assam", "Rajasthan", "Maharashtra", "Tamil Nadu",
]

DISTRICT_SAMPLES = [
    ("Barabanki", "Uttar Pradesh", "UP"),
    ("Varanasi", "Uttar Pradesh", "UP"),
    ("Bardhaman", "West Bengal", "WB"),
    ("Hooghly", "West Bengal", "WB"),
    ("Sehore", "Madhya Pradesh", "MP"),
    ("Nalanda", "Bihar", "BR"),
    ("Ranchi", "Jharkhand", "JH"),
    ("Cuttack", "Odisha", "OR"),
    ("Kamrup", "Assam", "AS"),
    ("Pune", "Maharashtra", "MH"),
]


def _save_csv(df: pd.DataFrame, rel_path: str) -> Path:
    out_path = PRIVATE_DIR / rel_path
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False)
    return out_path


def generate_business_enterprises(n_samples: int = 3600, seed: int = 42) -> Path:
    """Generate persona-calibrated rural MSME dataset for business success & segmentation."""
    rng = np.random.default_rng(seed)
    rows: List[Dict[str, object]] = []
    scores: List[float] = []
    for idx in range(n_samples):
        p = SECTOR_PERSONAS[idx % len(SECTOR_PERSONAS)]
        inv = rng.uniform(*p.invest_range)
        rev = rng.uniform(*p.rev_range)
        exp_ratio = rng.uniform(*p.exp_ratio_range)
        # Include realistic working-capital / margin stress enterprises (~25%)
        if rng.random() < 0.25:
            exp_ratio = rng.uniform(0.90, 1.12)
        exp = rev * exp_ratio
        emp = int(rng.integers(p.employees_range[0], p.employees_range[1] + 1))
        yrs = float(rng.uniform(0.3, 10.0))
        upi = float(rng.uniform(*p.upi_range))
        seas = float(rng.uniform(*p.seasonality_range))

        margin = (rev - exp) / max(rev, 1.0)
        rev_to_inv = min(2.5, rev / max(inv, 1.0))
        score = (
            3.6 * margin
            + 0.35 * rev_to_inv
            + 0.08 * yrs
            + 0.65 * upi
            - 0.35 * abs(seas - 1.0)
            + rng.normal(0.0, 0.24)
        )
        scores.append(float(score))
        rows.append(
            {
                "enterprise_id": f"ENT-{idx + 1:05d}",
                "sector": p.name,
                "state": INDIAN_STATES[idx % len(INDIAN_STATES)],
                "initial_investment": round(float(inv), 2),
                "monthly_revenue": round(float(rev), 2),
                "monthly_expenses": round(float(exp), 2),
                "employees": emp,
                "years_numeric": round(yrs, 2),
                "digital_upi_share": round(upi, 3),
                "seasonality_index": round(seas, 3),
            }
        )
    threshold = float(np.quantile(scores, 0.42))
    for row, sc in zip(rows, scores):
        row["success"] = int(sc > threshold)
    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return _save_csv(df, "business_prediction/rural_msme_enterprises.csv")


def generate_risk_dataset(n_samples: int = 3600, seed: int = 42) -> Path:
    """Generate balanced 3-class rural MSME risk dataset calibrated to cashflow & debt stress."""
    rng = np.random.default_rng(seed)
    exp_rev = rng.uniform(0.46, 1.15, size=n_samples)
    debt_rev = rng.uniform(0.0, 0.78, size=n_samples)
    recv = rng.uniform(0.0, 0.56, size=n_samples)
    vol = rng.uniform(0.05, 0.42, size=n_samples)
    yrs = rng.uniform(0.3, 10.0, size=n_samples)
    conc = rng.uniform(0.10, 0.90, size=n_samples)

    raw = (
        52.0 * np.clip(exp_rev - 0.45, 0.0, 1.0)
        + 36.0 * debt_rev
        + 24.0 * recv
        + 26.0 * vol
        + 16.0 * conc
        - 1.8 * yrs
        + rng.normal(0.0, 4.0, size=n_samples)
    )
    q_low, q_high = np.quantile(raw, [0.33, 0.67])
    risk_class = np.where(raw < q_low, 0, np.where(raw < q_high, 1, 2))

    df = pd.DataFrame(
        {
            "enterprise_id": [f"RSK-{i + 1:05d}" for i in range(n_samples)],
            "sector": [SECTOR_PERSONAS[i % len(SECTOR_PERSONAS)].name for i in range(n_samples)],
            "expense_to_revenue_ratio": np.round(exp_rev, 4),
            "debt_to_annual_rev_ratio": np.round(debt_rev, 4),
            "receivables_ratio": np.round(recv, 4),
            "revenue_volatility": np.round(vol, 4),
            "years_numeric": np.round(yrs, 2),
            "customer_concentration": np.round(conc, 4),
            "risk_class": risk_class,
        }
    )
    return _save_csv(df, "risk_detection/rural_msme_risk.csv")


def generate_timeseries_dataset(n_enterprises: int = 200, months: int = 24, seed: int = 42) -> Path:
    """Generate monthly rural enterprise revenue/expense series with Indian seasonality."""
    rng = np.random.default_rng(seed)
    rows: List[Dict[str, object]] = []
    for ent_idx in range(n_enterprises):
        p = SECTOR_PERSONAS[ent_idx % len(SECTOR_PERSONAS)]
        base_rev = rng.uniform(*p.rev_range)
        base_exp = base_rev * rng.uniform(*p.exp_ratio_range)
        growth = rng.uniform(0.002, 0.018)
        phase = rng.uniform(0.0, 1.0)
        for m in range(months):
            cal_month = (m % 12) + 1
            seasonal = 1.0 + 0.08 * np.sin(2.0 * np.pi * ((m % 12) / 12.0 + phase))
            if cal_month in (10, 11):  # Festive Diwali/Durga Puja boost
                seasonal += p.festival_boost
            elif cal_month in (7, 8):  # Monsoon slowdown
                seasonal -= p.monsoon_dip
            rev = base_rev * ((1.0 + growth) ** m) * seasonal * rng.uniform(0.94, 1.06)
            exp_shock = rng.uniform(1.12, 1.24) if rng.random() < 0.04 else 1.0
            exp = base_exp * ((1.0 + growth * 0.8) ** m) * (0.65 + 0.35 * seasonal) * exp_shock * rng.uniform(0.95, 1.05)
            rows.append(
                {
                    "enterprise_id": f"TS-{ent_idx + 1:04d}",
                    "sector": p.name,
                    "month_idx": m,
                    "calendar_month": cal_month,
                    "monthly_revenue": round(float(rev), 2),
                    "monthly_expenses": round(float(exp), 2),
                    "net_surplus": round(float(rev - exp), 2),
                }
            )
    df = pd.DataFrame(rows)
    return _save_csv(df, "financial_forecasting/rural_msme_monthly_timeseries.csv")


def generate_transactions_dataset(n_samples: int = 10000, anomaly_rate: float = 0.04, seed: int = 42) -> Path:
    """Generate rural business ledger transactions with realistic anomaly patterns."""
    rng = np.random.default_rng(seed)
    n_anom = int(n_samples * anomaly_rate)
    n_norm = n_samples - n_anom

    norm_rev = rng.uniform(50_000, 260_000, size=n_norm)
    norm_amt = np.clip(rng.lognormal(mean=8.85, sigma=0.72, size=n_norm), 150.0, 42_000.0)
    norm_ratio = np.clip(norm_amt / norm_rev, 0.005, 0.32)
    norm_exp = rng.binomial(1, 0.56, size=n_norm)
    norm_off = rng.binomial(1, 0.04, size=n_norm)
    norm_z = rng.normal(0.0, 0.85, size=n_norm)

    anom_rev = rng.uniform(50_000, 200_000, size=n_anom)
    anom_amt = rng.uniform(52_000, 210_000, size=n_anom)
    anom_ratio = np.clip(anom_amt / anom_rev, 0.45, 2.30)
    anom_exp = rng.binomial(1, 0.90, size=n_anom)
    anom_off = rng.binomial(1, 0.72, size=n_anom)
    anom_z = rng.uniform(2.7, 5.6, size=n_anom)

    patterns = ["normal"] * n_norm + [
        rng.choice(["off_hours_bulk_outflow", "vendor_invoice_spike", "split_cash_withdrawal"])
        for _ in range(n_anom)
    ]

    df = pd.DataFrame(
        {
            "transaction_id": [f"TX-{i + 1:06d}" for i in range(n_samples)],
            "sector": [SECTOR_PERSONAS[i % len(SECTOR_PERSONAS)].name for i in range(n_samples)],
            "amount": np.round(np.concatenate([norm_amt, anom_amt]), 2),
            "monthly_revenue": np.round(np.concatenate([norm_rev, anom_rev]), 2),
            "amount_to_monthly_rev_ratio": np.round(np.concatenate([norm_ratio, anom_ratio]), 4),
            "is_expense": np.concatenate([norm_exp, anom_exp]),
            "off_hours_flag": np.concatenate([norm_off, anom_off]),
            "category_zscore": np.round(np.concatenate([norm_z, anom_z]), 3),
            "anomaly_pattern": patterns,
            "is_anomaly": np.concatenate([np.zeros(n_norm, dtype=int), np.ones(n_anom, dtype=int)]),
        }
    )
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return _save_csv(df, "anomaly_detection/rural_msme_transactions.csv")


def _inject_ocr_noise(text: str, rng: np.random.Generator) -> str:
    """Apply light realistic OCR spacing/punctuation variation without destroying keywords."""
    if rng.random() < 0.35:
        text = text.replace(": ", " - ")
    if rng.random() < 0.25:
        text = text.replace("  ", " ").replace(". ", "\n")
    return text


def generate_document_ocr_dataset(per_class: int = 400, seed: int = 42) -> Path:
    """Generate 2,400 realistic OCR-noisy Indian MSME document texts across all 6 DOC_CLASSES."""
    rng = np.random.default_rng(seed)
    biz_prefixes = ["Annapurna", "Kisan", "Ganga", "Shakti", "Gramin", "Navjyoti", "Maa Durga", "Surya"]
    biz_types = ["Dairy Unit", "Kirana & Agro Depot", "Spice Mill", "Bamboo Craft SHG", "Food Processing", "Cold Storage"]
    banks = [("State Bank of India", "SBIN000"), ("Punjab National Bank", "PUNB012"), ("UCO Bank", "UCBA000"), ("Aryavart Bank", "BKID0AR")]

    rows: List[Dict[str, str]] = []
    base_date = date(2025, 1, 15)

    for i in range(per_class):
        dist, state, st_code = DISTRICT_SAMPLES[i % len(DISTRICT_SAMPLES)]
        bname = f"{biz_prefixes[i % len(biz_prefixes)]} {biz_types[(i // 3) % len(biz_types)]}"
        udyam = f"UDYAM-{st_code}-{rng.integers(10, 99)}-{rng.integers(1000000, 9999999)}"
        masked_pan = f"{''.join(rng.choice(list('ABCDEFGHJKLMNPQRSTUVWXYZ'), 2))}XXX{rng.integers(10, 99)}{rng.choice(list('ABCDEFGHJKLMNPQRSTUVWXYZ'))}"
        last4 = f"{rng.integers(1000, 9999)}"
        bank_name, ifsc_pref = banks[i % len(banks)]
        ifsc = f"{ifsc_pref}{rng.integers(1000, 9999)}"
        fssai = f"{rng.integers(10000000000000, 29999999999999)}"
        dt_issue = (base_date + timedelta(days=int(rng.integers(0, 500)))).strftime("%d/%m/%Y")
        dt_exp = (date(2027, 1, 1) + timedelta(days=int(rng.integers(30, 900)))).strftime("%Y-%m-%d")
        amt = int(rng.integers(25_000, 480_000))

        samples = {
            "Business Registration Certificate": [
                f"Ministry of MSME Government of India Udyam Registration Certificate {udyam} Enterprise Name {bname} District {dist} {state} Date of Commencement {dt_issue}",
                f"Udyam Registration Memorandum Micro Enterprise {bname} NIC Activity Food & Retail Registration No {udyam} Location {dist} {state} Verified SHG",
                f"Certificate of Shop and Establishment Registration Gram Panchayat {dist} {state} Trade Name {bname} Reference {udyam} Issued {dt_issue}",
            ],
            "PAN-Related Business Documentation": [
                f"Income Tax Department Govt of India Permanent Account Number e-PAN Card Holder {bname} Masked PAN {masked_pan} Assessment Entity Proprietorship {dist}",
                f"PAN Verification Record Tax Deduction Reference {masked_pan} Entity {bname} Income Tax India Jurisdiction {dist} {state}",
                f"Permanent Account Number Acknowledgement Proprietorship Firm {bname} PAN Ref {masked_pan} Date {dt_issue} Verified Business KYC",
            ],
            "Aadhaar-Related Business Documentation (Masked Only)": [
                f"Unique Identification Authority of India UIDAI Masked e-Aadhaar Verification XXXX-XXXX-{last4} Resident Address {dist} {state} Consent Verified",
                f"UIDAI Virtual ID VID Masked Aadhaar Copy Last 4 Digits {last4} XXXX-XXXX-{last4} Offline XML KYC for {bname} {dist}",
                f"Government of India Masked Identity Card VID Document Ending {last4} Address Confirmation {dist} {state} Rural Enterprise KYC",
            ],
            "Bank Statements": [
                f"Statement of Bank Account {bank_name} Branch {dist} IFSC {ifsc} Account Holder {bname} Opening Balance Rs {amt} Closing Balance INR {amt + 14500} UPI NEFT Credits",
                f"Regional Rural Bank 6 Months Passbook Ledger {bank_name} IFSC {ifsc} Deposits Withdrawals RTGS Merchant Settlement Closing Balance Rs {amt}",
                f"Current Account Cashflow Statement {bank_name} {dist} {state} IFSC {ifsc} Total Credits Rs {amt + 32000} Total Debits Rs {amt}",
            ],
            "Income Records": [
                f"Income Tax Return Acknowledgement ITR-4 Sugam Gross Turnover Rs {amt * 6} Net Taxable Income Rs {amt} Assessee {bname} {dist} {state}",
                f"Chartered Accountant Certified Annual Income Certificate Profit and Loss Statement Net Revenue Rs {amt * 4} Operating Surplus Rs {amt} {bname}",
                f"Quarterly Business Income & Turnover Record Sales Ledger Rs {amt * 2} Net Profit Rs {int(amt * 0.45)} Verified Enterprise {bname} {dist}",
            ],
            "FSSAI / Trade License": [
                f"Food Safety and Standards Authority of India FSSAI Registration Certificate License Number {fssai} FBO Name {bname} Valid Until {dt_exp} {dist} {state}",
                f"State Food Safety Department Hygiene Compliance Certificate FSSAI Reg {fssai} Expiry Date {dt_exp} Dairy and Spice Packaging Unit {bname}",
                f"Municipal Panchayat Commercial Trade License & FSSAI Renewal {fssai} Premises {dist} {state} Valid Till {dt_exp} Fee Paid Rs 1500",
            ],
        }

        for label, variants in samples.items():
            raw = variants[i % len(variants)]
            rows.append({"text": _inject_ocr_noise(raw, rng), "label": label})

    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return _save_csv(df, "document_intelligence/rural_msme_documents.csv")


def curate_real_schemes_dataset() -> Path | None:
    """Filter real updated_data.csv down to relevant Indian rural/MSME/agri/finance schemes."""
    raw_path = PRIVATE_DIR / "schemes" / "updated_data.csv"
    if not raw_path.exists():
        return None
    df = pd.read_csv(raw_path)
    if "Unnamed: 9" in df.columns:
        df = df.drop(columns=["Unnamed: 9"])

    keep_pattern = re.compile(
        r"Agriculture|Rural|Business|Entrepreneurship|Banking|Financial Services|Skills|Employment|Women",
        re.IGNORECASE,
    )
    pure_edu = df["schemeCategory"].astype(str).str.strip().str.lower() == "education & learning"
    mask = df["schemeCategory"].astype(str).str.contains(keep_pattern, na=False) & (~pure_edu)
    filtered = df[mask].copy()

    for col in ("scheme_name", "slug", "details", "benefits", "eligibility", "application", "documents", "level", "schemeCategory", "tags"):
        if col in filtered.columns:
            filtered[col] = (
                filtered[col]
                .fillna("")
                .astype(str)
                .str.replace("\ufeff", "", regex=False)
                .str.replace(r"\s+", " ", regex=True)
                .str.strip()
            )

    filtered = filtered[filtered["slug"] != ""].drop_duplicates(subset=["slug"]).reset_index(drop=True)
    filtered["official_portal_ref"] = "https://www.myscheme.gov.in/schemes/" + filtered["slug"]
    return _save_csv(filtered, "schemes/rural_msme_schemes_filtered.csv")


def generate_district_demand_index(seed: int = 42) -> Path:
    """Generate district-level rural MSME demand & UPI readiness index across Indian districts."""
    rng = np.random.default_rng(seed)
    geo_path = PRIVATE_DIR / "weather_historical" / "Custom_Crops_yield_Historical_Dataset.csv"
    pairs: List[tuple[str, str]] = []
    if geo_path.exists():
        geo = pd.read_csv(geo_path, usecols=["State Name", "Dist Name"]).drop_duplicates()
        pairs = [(str(r["State Name"]).strip(), str(r["Dist Name"]).strip()) for _, r in geo.iterrows()]
    if not pairs:
        pairs = [(st, dist) for dist, st, _ in DISTRICT_SAMPLES]

    rows: List[Dict[str, object]] = []
    for state, district in sorted(set(pairs)):
        dairy = float(np.clip(62 + (10 if state in {"Uttar Pradesh", "Bihar", "Rajasthan", "Madhya Pradesh", "West Bengal"} else 0) + rng.normal(0, 7), 35, 95))
        retail = float(np.clip(66 + rng.normal(0, 8), 40, 96))
        food = float(np.clip(60 + (8 if state in {"Odisha", "Assam", "West Bengal", "Uttar Pradesh", "Tamil Nadu"} else 0) + rng.normal(0, 8), 35, 95))
        equip = float(np.clip(58 + (9 if state in {"Bihar", "Uttar Pradesh", "Maharashtra", "Madhya Pradesh", "Assam"} else 0) + rng.normal(0, 9), 30, 94))
        artisan = float(np.clip(54 + (10 if state in {"West Bengal", "Assam", "Odisha", "Rajasthan", "Uttar Pradesh"} else 0) + rng.normal(0, 9), 30, 93))
        upi_ready = float(np.clip(0.45 + rng.normal(0, 0.14), 0.15, 0.88))
        rows.append(
            {
                "state": state,
                "district": district,
                "dairy_demand_idx": round(dairy, 1),
                "retail_agri_demand_idx": round(retail, 1),
                "food_processing_demand_idx": round(food, 1),
                "equipment_rental_demand_idx": round(equip, 1),
                "artisan_demand_idx": round(artisan, 1),
                "upi_readiness_score": round(upi_ready, 3),
                "is_synthetic": True,
            }
        )
    return _save_csv(pd.DataFrame(rows), "demand_prediction/district_msme_demand_index.csv")


def generate_multilingual_intents_dataset(per_intent: int = 300, seed: int = 42) -> Path:
    """Generate 1,500 EN/HI/BN/Hinglish queries for rural assistant intent routing."""
    rng = np.random.default_rng(seed)
    templates: Dict[str, List[tuple[str, str]]] = {
        "scheme_rag": [
            ("en", "Which government subsidy or MUDRA loan can I get for my {biz}?"),
            ("en", "Check PMEGP and PMFME eligibility for a {biz} in {dist}"),
            ("hi", "मेरे {biz} के लिए सरकारी योजना और सब्सिडी बताएं"),
            ("hi", "पीएम मुद्रा लोन या विश्वकर्मा योजना की पात्रता क्या है?"),
            ("bn", "আমার {biz}-এর জন্য কোন সরকারি প্রকল্প ও ভর্তুকি আছে?"),
            ("bn", "মুদ্রা ঋণ বা পিএমইজিপি পাওয়ার যোগ্যতা কী?"),
            ("hi", "Mera {biz} hai sarkari loan ya subsidy kaise milega"),
        ],
        "finance_summary": [
            ("en", "Show my monthly income, expenses, and cashflow forecast for {biz}"),
            ("en", "Were any unusual expense anomalies flagged in my ledger this month?"),
            ("hi", "मेरे {biz} का मासिक आय, खर्च और मुनाफा सारांश दिखाएं"),
            ("hi", "क्या मेरे खाते में कोई संदिग्ध लेनदेन या ज्यादा खर्च दिखा है?"),
            ("bn", "আমার {biz}-এর মাসিক আয়, ব্যয় ও নগদ প্রবাহের হিসাব দেখান"),
            ("bn", "এই মাসে কি কোনো অস্বাভাবিক খরচ বা লেনদেন ধরা পড়েছে?"),
            ("hi", "Is mahine ka kharcha aur kamai ka hisab aur profit batao"),
        ],
        "risk_check": [
            ("en", "What is the financial risk score and debt alert for my {biz}?"),
            ("en", "Check overdue customer receivables and loan default risk"),
            ("hi", "मेरे {biz} का जोखिम स्कोर और कर्ज की चेतावनी बताएं"),
            ("hi", "बकाया उधार और ऋण जोखिम कम करने का तरीका बताएं"),
            ("bn", "আমার {biz}-এর আর্থিক ঝুঁকির স্কোর ও ঋণের সতর্কতা জানান"),
            ("bn", "বকেয়া টাকা ও ব্যবসার ঝুঁকি কীভাবে কমাবো?"),
            ("hi", "Mere business me karz aur udhar ka risk kitna hai"),
        ],
        "business_growth": [
            ("en", "Give me a business growth and expansion plan for {biz} in {dist}"),
            ("en", "What are the best hyperlocal rural business opportunities with ₹2 lakh?"),
            ("hi", "{dist} में {biz} को बढ़ाने के लिए नया व्यापार प्लान बनाएं"),
            ("hi", "कम पूंजी में गांव में कौन सा नया व्यवसाय शुरू करना लाभदायक होगा?"),
            ("bn", "{dist}-এ {biz} বড় করার জন্য ব্যবসার পরিকল্পনা দিন"),
            ("bn", "গ্রামে কম পুঁজিতে কোন নতুন ব্যবসা শুরু করলে ভালো লাভ হবে?"),
            ("hi", "Gaon me {biz} ko kaise badhaye aur naya plan banaye"),
        ],
        "general_advisory": [
            ("en", "Hello, how can RuralBiz AI help me manage my village shop better?"),
            ("en", "What steps should I follow to formalize my micro-enterprise?"),
            ("hi", "नमस्ते, मैं अपने गांव के छोटे व्यवसाय की शुरुआत कैसे करूं?"),
            ("hi", "दुकान का दैनिक हिसाब और बचत सुधारने के सामान्य सुझाव दें"),
            ("bn", "নমস্কার, আমি আমার গ্রামের ছোট ব্যবসা কীভাবে ভালোভাবে চালাবো?"),
            ("bn", "ব্যবসার দৈনিক হিসাব ও সঞ্চয় বাড়ানোর সাধারণ পরামর্শ দিন"),
            ("hi", "Namaste mujhe apna gaon ka kaam shuru karne me madad chahiye"),
        ],
    }
    biz_names = ["kirana store", "dairy unit", "spice mill", "bamboo workshop", "tailoring shop", "agri depot"]
    dists = [d[0] for d in DISTRICT_SAMPLES]

    rows: List[Dict[str, str]] = []
    for intent, pool in templates.items():
        for i in range(per_intent):
            lang, tmpl = pool[i % len(pool)]
            text = tmpl.format(
                biz=biz_names[(i + len(intent)) % len(biz_names)],
                dist=dists[(i * 3) % len(dists)],
            )
            if rng.random() < 0.25:
                text = text.rstrip("?।")
            rows.append({"text": text, "language": lang, "intent": intent})

    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return _save_csv(df, "multilingual/rural_assistant_intents.csv")


def main() -> None:
    paths = [
        generate_business_enterprises(),
        generate_risk_dataset(),
        generate_timeseries_dataset(),
        generate_transactions_dataset(),
        generate_document_ocr_dataset(),
        generate_district_demand_index(),
        generate_multilingual_intents_dataset(),
    ]
    schemes_path = curate_real_schemes_dataset()
    if schemes_path is not None:
        paths.append(schemes_path)

    for p in paths:
        rows = len(pd.read_csv(p))
        print(f"Generated {p.relative_to(REPO_ROOT)} ({rows} rows)")


if __name__ == "__main__":
    main()
