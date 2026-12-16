"""Rule-based and profile-aware eligibility matching engine for Indian rural schemes."""

from typing import Any, Dict, List


def evaluate_scheme_eligibility(
    scheme: Dict[str, Any],
    profile: Dict[str, Any],
) -> Dict[str, Any]:
    """Evaluate a user/business profile against a scheme's verified eligibility rules.

    Note: Always outputs a transparent provisional match status; final eligibility
    must be verified on the official issuing portal/lending institution.
    """
    sector_text = (
        f"{profile.get('business_category', '')} "
        f"{profile.get('business_type', '')} "
        f"{profile.get('business_name', '')}"
    ).lower()
    initial_investment = float(profile.get("initial_investment", 0.0) or 0.0)
    employees = int(profile.get("employees", 1) or 1)
    rules: List[Dict[str, Any]] = scheme.get("rules", [])

    matched_reasons: List[str] = []
    unmet_reasons: List[str] = []
    mandatory_failed = False

    for rule in rules:
        rtype = rule.get("rule_type", "")
        cfg = rule.get("rule_config", {}) or {}
        desc = rule.get("description", "Scheme condition")
        is_mandatory = bool(rule.get("is_mandatory", False))

        passed = True
        if rtype == "sector_match":
            allowed = [str(s).lower() for s in cfg.get("allowed_sectors", [])]
            passed = any(kw in sector_text for kw in allowed) if allowed else True
        elif rtype == "max_investment":
            max_inr = float(cfg.get("max_inr", 1e9))
            passed = initial_investment <= max_inr
        elif rtype == "max_employees":
            max_emp = int(cfg.get("max_employees", 100))
            passed = employees <= max_emp
        elif rtype == "demographic_or_priority":
            flags = cfg.get("requires_any_flag", [])
            passed = any(bool(profile.get(flag, False)) for flag in flags)

        if passed:
            matched_reasons.append(desc)
        else:
            unmet_reasons.append(desc)
            if is_mandatory:
                mandatory_failed = True

    total_rules = max(1, len(rules))
    if not rules:
        score = 65
    else:
        raw_ratio = len(matched_reasons) / total_rules
        score = int(round(35 + raw_ratio * 60)) if not mandatory_failed else int(round(20 + raw_ratio * 35))

    if mandatory_failed:
        status_label = "Lower Match — Verify Sector Scope"
    elif score >= 75 and not unmet_reasons:
        status_label = "Strong Match (Verify Official Portal)"
    else:
        status_label = "Potentially Eligible — Check Conditions"

    return {
        "scheme_id": str(scheme["id"]),
        "slug": scheme["slug"],
        "name": scheme["name"],
        "issuing_authority": scheme["issuing_authority"],
        "level": scheme["level"],
        "category": scheme["category"],
        "match_score": max(10, min(98, score)),
        "eligibility_status": status_label,
        "matched_reasons": matched_reasons,
        "conditions_to_verify": unmet_reasons + [scheme["eligibility_summary"]],
        "benefits": scheme["benefits"],
        "required_documents": scheme["required_documents"],
        "official_source_title": scheme["official_source_title"],
        "official_url": scheme["official_url"],
        "last_verified_date": scheme["last_verified_date"],
        "disclaimer": (
            "Provisional eligibility matching only — not a statutory guarantee. Confirm active terms "
            "and deadlines directly on the official issuing portal."
        ),
    }
