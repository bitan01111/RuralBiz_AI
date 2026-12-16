"""Intent detection & multilingual grounded response formatter for authorized business tools."""

from functools import lru_cache
from typing import Any, Dict, List, Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from ai_engine.data_loaders import load_multilingual_intents_dataset
from ai_engine.multilingual.languages import detect_script_language

_INTENT_KEYWORDS: Dict[str, List[str]] = {
    "scheme_rag": [
        "scheme", "mudra", "pmegp", "vishwakarma", "subsidy", "loan", "eligibility",
        "yojana", "sarkari", "योजना", "सब्सिडी", "मुद्रा", "ঋণ", "প্রকল্প", "ভর্তুকি",
    ],
    "finance_summary": [
        "expense", "income", "cash", "cashflow", "ledger", "anomaly", "transaction", "profit",
        "revenue", "खर्च", "आय", "मुनाफा", "लाभ", "খরচ", "আয়", "লাভ", "ব্যয়",
    ],
    "risk_check": [
        "risk", "debt", "alert", "warning", "default", "जोखिम", "ঝুঁকি", "সতর্কতা",
    ],
    "business_growth": [
        "plan", "expand", "grow", "advice", "opportunity", "व्यवसाय", "योजना बना", "ব্যবসা", "পরামর্শ",
    ],
}


@lru_cache(maxsize=1)
def _get_intent_classifier() -> Optional[Pipeline]:
    df = load_multilingual_intents_dataset()
    if df is None or df.empty:
        return None
    pipe = Pipeline(
        [
            ("tfidf", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), max_features=4000)),
            ("clf", LogisticRegression(max_iter=500, random_state=42)),
        ]
    )
    pipe.fit(df["text"].astype(str), df["intent"].astype(str))
    return pipe


def classify_assistant_intent(message: str) -> str:
    """Route a multilingual user query to an authorized RuralBiz AI tool."""
    low = (message or "").lower()
    for intent in ("scheme_rag", "risk_check", "finance_summary", "business_growth"):
        if any(kw in low for kw in _INTENT_KEYWORDS[intent]):
            return intent
    clf = _get_intent_classifier()
    if clf is not None and len(low.strip()) >= 6:
        probs = clf.predict_proba([message])[0]
        best_idx = int(probs.argmax())
        if float(probs[best_idx]) >= 0.45:
            return str(clf.classes_[best_idx])
    return "general_advisory"


def format_multilingual_response(
    *,
    message: str,
    requested_language: str,
    intent: str,
    business_name: str,
    tool_outputs: Dict[str, Any],
) -> Dict[str, Any]:
    """Compose grounded EN/HI/BN responses strictly from authorized tool outputs."""
    lang = detect_script_language(message, requested_language)
    fin = tool_outputs.get("finance") or {}
    rag = tool_outputs.get("rag") or {}
    risk = tool_outputs.get("risk") or {}
    biz = tool_outputs.get("business") or {}

    bname = business_name or "your enterprise"
    rev = float(fin.get("total_income") or biz.get("monthly_revenue") or 0.0)
    exp = float(fin.get("total_expenses") or biz.get("monthly_expenses") or 0.0)
    profit = rev - exp
    anom = int(fin.get("anomaly_count") or 0)

    tools_used: List[str] = list(tool_outputs.get("tools_invoked", []))
    citations: List[Dict[str, Any]] = list(rag.get("citations", []))

    if intent == "scheme_rag" and rag:
        if lang == "hi":
            names = ", ".join(c["scheme_name"] for c in citations) or "संबंधित सरकारी योजनाएं"
            answer = (
                f"{bname} के लिए सत्यापित सरकारी योजना जानकारी ({names}): {rag.get('answer', '')} "
                "अंतिम पात्रता और आवेदन शर्तों की पुष्टि सीधे नीचे दिए गए आधिकारिक सरकारी पोर्टल पर करें।"
            )
        elif lang == "bn":
            names = ", ".join(c["scheme_name"] for c in citations) or "সংশ্লিষ্ট সরকারি প্রকল্প"
            answer = (
                f"{bname}-এর জন্য যাচাইকৃত সরকারি প্রকল্প তথ্য ({names}): {rag.get('answer', '')} "
                "চূড়ান্ত যোগ্যতা ও শর্তাবলী নিচে উল্লেখিত অফিসিয়াল সরকারি পোর্টালে যাচাই করুন।"
            )
        else:
            answer = str(rag.get("answer", ""))
        return {"language": lang, "answer": answer, "tools_used": tools_used, "citations": citations}

    if intent == "risk_check" and risk:
        score = risk.get("overall_score", "N/A")
        cat = risk.get("risk_category", "Unknown")
        if lang == "hi":
            answer = (
                f"{bname} का ML जोखिम स्कोर {score}/100 ({cat} श्रेणी) है। "
                f"मुख्य सुझाव: {'; '.join(risk.get('mitigations', [])[:2])}।"
            )
        elif lang == "bn":
            answer = (
                f"{bname}-এর ML ঝুঁকি স্কোর {score}/100 ({cat} স্তর)। "
                f"মূল পরামর্শ: {'; '.join(risk.get('mitigations', [])[:2])}।"
            )
        else:
            answer = (
                f"Authorized Risk Analysis for {bname}: Overall score is {score}/100 ({cat} Risk) "
                f"via {risk.get('model_version', 'ML Risk Classifier')}. Key mitigations: "
                + "; ".join(risk.get("mitigations", [])[:2])
            )
        return {"language": lang, "answer": answer, "tools_used": tools_used, "citations": citations}

    if intent == "finance_summary":
        if lang == "hi":
            answer = (
                f"{bname} का वित्तीय सारांश: आय ₹{rev:,.0f}, खर्च ₹{exp:,.0f}, और शुद्ध अधिशेष ₹{profit:,.0f} है। "
                f"संदिग्ध लेनदेन अलर्ट: {anom}।"
            )
        elif lang == "bn":
            answer = (
                f"{bname}-এর আর্থিক সারসংক্ষেপ: মোট আয় ₹{rev:,.0f}, ব্যয় ₹{exp:,.0f}, এবং নিট উদ্বৃত্ত ₹{profit:,.0f}। "
                f"অস্বাভাবিক লেনদেন সতর্কতা: {anom}টি।"
            )
        else:
            answer = (
                f"Financial Ledger Snapshot for {bname}: Income ₹{rev:,.0f}, Expenses ₹{exp:,.0f}, "
                f"Net Balance ₹{profit:,.0f}. Isolation Forest flagged {anom} anomalous transaction(s)."
            )
        return {"language": lang, "answer": answer, "tools_used": tools_used, "citations": citations}

    # Business growth / general advisory fallback (EN/HI/BN)
    if lang == "hi":
        answer = (
            f"नमस्ते! {bname} की वर्तमान आय ₹{rev:,.0f} और खर्च ₹{exp:,.0f} (अधिशेष ₹{profit:,.0f}) है। "
            "लाभ बढ़ाने के लिए कम से कम 1.5 महीने के खर्च के बराबर कार्यशील पूंजी सुरक्षित रखें, दैनिक UPI रिकॉर्ड बनाए रखें "
            "और PM MUDRA / PMEGP जैसी योजनाओं की जांच Government Schemes पेज पर करें।"
        )
    elif lang == "bn":
        answer = (
            f"নমস্কার! {bname}-এর বর্তমান মাসিক আয় ₹{rev:,.0f} এবং ব্যয় ₹{exp:,.0f} (উদ্বৃত্ত ₹{profit:,.0f})। "
            "ব্যবসা বাড়াতে অন্তত ১.৫ মাসের খরচের সমান কার্যকরী মূলধন রাখুন, ডিজিটাল UPI হিসাব বজায় রাখুন "
            "এবং Government Schemes পৃষ্ঠায় PM MUDRA / PMEGP যাচাই করুন।"
        )
    else:
        answer = (
            f"Namaste! Based on {bname}'s profile (monthly revenue ₹{rev:,.0f}, expenses ₹{exp:,.0f}, "
            f"estimated surplus ₹{profit:,.0f}), keep at least 1.5x monthly expenses as working-capital buffer, "
            "monitor anomaly alerts under Financial Insights, and review eligible Central/State schemes under Government Schemes."
        )
    return {"language": lang, "answer": answer, "tools_used": tools_used, "citations": citations}
