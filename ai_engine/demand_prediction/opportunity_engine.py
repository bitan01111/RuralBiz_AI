"""Hyperlocal rural business opportunity scoring and structured business plan generator.

NOTE: Regional demand indices and benchmark cost templates are explicitly tagged
`is_synthetic_benchmark=True` as reference planning baselines until live district
survey feeds are connected in production.
"""

from dataclasses import asdict, dataclass
import math
from typing import Any, Dict, List

from ai_engine.data_loaders import lookup_district_crop_weather, lookup_district_demand_profile


@dataclass(frozen=True)
class OpportunityTemplate:
    id: str
    title: str
    sector: str
    min_capital_inr: int
    recommended_capital_inr: int
    typical_margin_pct: float
    resource_tags: List[str]
    favored_states: List[str]
    equipment: List[Dict[str, Any]]
    marketing_channels: List[str]
    demand_drivers: str


REGIONAL_OPPORTUNITY_CATALOG: List[OpportunityTemplate] = [
    OpportunityTemplate(
        id="opp-dairy-chilling",
        title="Village Milk Collection & Chilling Micro-Center",
        sector="Dairy & Livestock",
        min_capital_inr=120000,
        recommended_capital_inr=220000,
        typical_margin_pct=22.0,
        resource_tags=["livestock", "dairy", "fodder", "water", "road-access"],
        favored_states=["Uttar Pradesh", "Bihar", "Rajasthan", "Madhya Pradesh", "West Bengal"],
        equipment=[
            {"item": "Stainless-steel milk cans (40L x 10)", "estimated_cost_inr": 32000},
            {"item": "Digital milk fat & SNF analyzer", "estimated_cost_inr": 38000},
            {"item": "Compact bulk milk cooler (300L)", "estimated_cost_inr": 95000},
            {"item": "Digital weighing scale & ledger printer", "estimated_cost_inr": 15000},
        ],
        marketing_channels=[
            "Direct morning/evening procurement contracts with 35–60 village dairy households",
            "B2B supply linkage with block-level cooperative unions and sweet shops",
            "Transparent digital fat-percentage payout slips via WhatsApp/SMS",
        ],
        demand_drivers="Year-round household milk demand with festival peaks; strong cooperative procurement.",
    ),
    OpportunityTemplate(
        id="opp-kirana-agri",
        title="Hybrid Rural Kirana & Agri-Input Depot",
        sector="Rural Retail & Agri Inputs",
        min_capital_inr=80000,
        recommended_capital_inr=160000,
        typical_margin_pct=19.5,
        resource_tags=["farming", "village-market", "retail", "seeds", "irrigation"],
        favored_states=["Uttar Pradesh", "Bihar", "West Bengal", "Odisha", "Maharashtra"],
        equipment=[
            {"item": "Steel display racks & storage bins", "estimated_cost_inr": 28000},
            {"item": "Electronic platform & counter scales", "estimated_cost_inr": 12000},
            {"item": "Moisture-proof grain/seed pallets", "estimated_cost_inr": 16000},
            {"item": "UPI QR soundbox & barcode billing tablet", "estimated_cost_inr": 14000},
        ],
        marketing_channels=[
            "Weekly haat-day combo bundles for staples and seasonal vegetable seeds",
            "WhatsApp broadcast list for pre-booking fertilizer and Kharif/Rabi inputs",
            "Credit-card/UPI digital receipt ledger for repeat village families",
        ],
        demand_drivers="High repeat daily footfall for groceries paired with seasonal agri-input spikes.",
    ),
    OpportunityTemplate(
        id="opp-spice-mill",
        title="Women-Led Spice Grinding & Micro Food Packaging Unit",
        sector="Food Processing & Packaging",
        min_capital_inr=100000,
        recommended_capital_inr=185000,
        typical_margin_pct=26.0,
        resource_tags=["turmeric", "chilli", "pulses", "grains", "shg", "solar"],
        favored_states=["Odisha", "Assam", "West Bengal", "Uttar Pradesh", "Tamil Nadu"],
        equipment=[
            {"item": "SS hammer-mill pulverizer (5 HP)", "estimated_cost_inr": 54000},
            {"item": "Batch pouch sealing & nitrogen-flush sealer", "estimated_cost_inr": 26000},
            {"item": "Stainless-steel sorting table & trays", "estimated_cost_inr": 22000},
            {"item": "Digital batch weighing & FSSAI label printer", "estimated_cost_inr": 18000},
        ],
        marketing_channels=[
            "Supply standardized 100g/500g pouches to 25+ nearby kirana stores",
            "District ODOP / SHG exhibition stalls and block-level institutional kitchens",
            "Direct farm-gate sourcing from local turmeric and chilli growers",
        ],
        demand_drivers="Strong margin uplift from raw agricultural produce to hygienic packaged spices.",
    ),
    OpportunityTemplate(
        id="opp-custom-hiring",
        title="Agri-Equipment Rental & Solar Cold-Crate Hub",
        sector="Agri Services & Equipment",
        min_capital_inr=150000,
        recommended_capital_inr=280000,
        typical_margin_pct=28.0,
        resource_tags=["horticulture", "vegetables", "farming", "irrigation", "solar"],
        favored_states=["Bihar", "Uttar Pradesh", "Maharashtra", "Madhya Pradesh", "Assam"],
        equipment=[
            {"item": "Power weeder & battery sprayers (4 units)", "estimated_cost_inr": 78000},
            {"item": "Insulated ventilated harvest crates (80 units)", "estimated_cost_inr": 44000},
            {"item": "Moisture meter & basic service toolkit", "estimated_cost_inr": 18000},
        ],
        marketing_channels=[
            "Per-acre booking schedule shared via Gram Panchayat and FPO WhatsApp groups",
            "Pre-harvest crate rental tie-ups with vegetable mandi aggregators",
            "Seasonal preventive maintenance packages for smallholder farmers",
        ],
        demand_drivers="High smallholder demand for affordable mechanization without individual capex.",
    ),
    OpportunityTemplate(
        id="opp-bamboo-artisan",
        title="Rural Artisan Craft & Utility Packaging Workshop",
        sector="Handicraft & Artisan Trade",
        min_capital_inr=50000,
        recommended_capital_inr=95000,
        typical_margin_pct=29.0,
        resource_tags=["bamboo", "cane", "handicraft", "forest", "artisan"],
        favored_states=["Assam", "Odisha", "West Bengal", "Madhya Pradesh"],
        equipment=[
            {"item": "Bamboo splitting & finishing bench tools", "estimated_cost_inr": 24000},
            {"item": "Solar/electric treatment & drying rack", "estimated_cost_inr": 18000},
            {"item": "Measuring, branding & eco-packaging kit", "estimated_cost_inr": 12000},
        ],
        marketing_channels=[
            "B2B eco-friendly baskets and hamper supply for regional tea/sweet retailers",
            "PM Vishwakarma / State emporium and regional mela participation",
            "Catalog sharing with urban sustainable-goods wholesalers",
        ],
        demand_drivers="Low raw material cost near forest/bamboo belts and rising eco-packaging demand.",
    ),
]


def score_hyperlocal_opportunities(
    *,
    state: str,
    district: str,
    available_capital_inr: float,
    preferred_sector: str = "",
    local_resources: List[str] | None = None,
) -> Dict[str, Any]:
    """Rank hyperlocal rural business opportunities by capital fit, state profile, and resources."""
    resources_norm = {r.strip().lower() for r in (local_resources or []) if r.strip()}
    sector_norm = preferred_sector.strip().lower()
    state_norm = state.strip().lower()

    demand_profile = lookup_district_demand_profile(state, district)

    ranked: List[Dict[str, Any]] = []
    for tmpl in REGIONAL_OPPORTUNITY_CATALOG:
        # Capital fit (0 - 40 pts)
        if available_capital_inr >= tmpl.recommended_capital_inr:
            cap_score = 40.0
            capital_note = "Meets recommended capital requirement"
        elif available_capital_inr >= tmpl.min_capital_inr:
            ratio = (available_capital_inr - tmpl.min_capital_inr) / max(
                1, tmpl.recommended_capital_inr - tmpl.min_capital_inr
            )
            cap_score = 26.0 + 14.0 * ratio
            capital_note = "Meets minimum viable capital; phase equipment expansion"
        else:
            shortfall_ratio = available_capital_inr / max(1, tmpl.min_capital_inr)
            cap_score = max(5.0, 22.0 * shortfall_ratio)
            capital_note = (
                f"Capital gap of ~INR {int(tmpl.min_capital_inr - available_capital_inr):,}; "
                "consider MUDRA/PMEGP credit support"
            )

        # Regional alignment (0 - 25 pts) + calibrated district demand adjustment
        state_match = any(s.lower() == state_norm for s in tmpl.favored_states)
        region_score = 25.0 if state_match else 14.0
        if demand_profile:
            sec_low = tmpl.sector.lower()
            idx_key = (
                "dairy" if "dairy" in sec_low else
                "retail" if "retail" in sec_low else
                "food" if "food" in sec_low else
                "equipment" if "equipment" in sec_low else
                "artisan"
            )
            region_score = round(0.5 * region_score + 0.5 * (demand_profile[idx_key] * 0.25), 1)

        # Resource overlap (0 - 25 pts)
        if resources_norm:
            overlap = len(resources_norm.intersection(set(tmpl.resource_tags)))
            resource_score = min(25.0, 8.0 + overlap * 7.0)
        else:
            resource_score = 15.0

        # Sector preference (0 - 10 pts)
        sector_score = 10.0 if sector_norm and sector_norm in tmpl.sector.lower() else 4.0

        fit_score = min(98, round(cap_score + region_score + resource_score + sector_score))
        est_monthly_rev = round(tmpl.recommended_capital_inr * 0.72, -2)
        est_monthly_profit = round(est_monthly_rev * (tmpl.typical_margin_pct / 100.0), -2)

        ranked.append(
            {
                "opportunity_id": tmpl.id,
                "title": tmpl.title,
                "sector": tmpl.sector,
                "fit_score": fit_score,
                "min_capital_inr": tmpl.min_capital_inr,
                "recommended_capital_inr": tmpl.recommended_capital_inr,
                "capital_readiness_note": capital_note,
                "estimated_monthly_revenue_inr": est_monthly_rev,
                "estimated_monthly_profit_inr": est_monthly_profit,
                "typical_margin_pct": tmpl.typical_margin_pct,
                "demand_drivers": f"{district} ({state}): {tmpl.demand_drivers}",
                "key_equipment": tmpl.equipment,
                "marketing_channels": tmpl.marketing_channels,
            }
        )

    geo_stats = lookup_district_crop_weather(state, district)
    crop_suffix = ""
    if geo_stats:
        crops_fmt = ", ".join(
            f"{crop} ({yld:.0f} kg/ha)"
            for crop, yld in geo_stats["top_crops_avg_yield_kg_ha"].items()
        )
        crop_suffix = (
            f" Historical telemetry ({geo_stats['match_scope']} match: "
            f"{geo_stats['avg_rainfall_mm']} mm rainfall, {geo_stats['avg_temperature_c']} °C, "
            f"top crops: {crops_fmt})."
        )

    ranked.sort(key=lambda item: item["fit_score"], reverse=True)
    if crop_suffix:
        for item in ranked:
            if any(k in item["sector"].lower() for k in ("agri", "dairy", "food", "cold")):
                item["demand_drivers"] = f"{item['demand_drivers']}{crop_suffix}"

    return {
        "state": state,
        "district": district,
        "available_capital_inr": available_capital_inr,
        "is_synthetic_benchmark": True,
        "benchmark_notice": (
            "Capital & profit figures remain benchmark estimates; "
            + (
                f"district crop & weather stats loaded from local historical dataset ({geo_stats['records_matched']} records)."
                if geo_stats
                else "synthetic baseline active (private district dataset not mounted)."
            )
        ),
        "opportunities": ranked,
    }


def generate_structured_business_plan(
    *,
    title: str,
    business_category: str,
    location: str,
    state: str,
    district: str,
    initial_investment: float,
    monthly_revenue: float,
    monthly_expenses: float,
    challenges: str,
    goals: str,
) -> Dict[str, Any]:
    """Generate a complete business plan with equipment, expenses, revenue, marketing, and advisory."""
    cat_norm = business_category.lower()
    matched = REGIONAL_OPPORTUNITY_CATALOG[1]
    for tmpl in REGIONAL_OPPORTUNITY_CATALOG:
        if any(word in tmpl.sector.lower() for word in cat_norm.split() if len(word) > 3):
            matched = tmpl
            break

    equipment_items = [asdict(matched)["equipment"]][0]
    equipment_total = sum(int(e["estimated_cost_inr"]) for e in equipment_items)
    working_capital = max(15000.0, round(initial_investment - equipment_total))
    if working_capital < 0:
        working_capital = round(initial_investment * 0.35)

    # Monthly expense breakdown scaled around entered monthly_expenses
    base_exp = max(10000.0, monthly_expenses)
    expense_breakdown = [
        {"category": "Inventory & Raw Material Procurement", "monthly_inr": round(base_exp * 0.65)},
        {"category": "Premises Rent & Power/Solar Utilities", "monthly_inr": round(base_exp * 0.13)},
        {"category": "Local Transport & Packaging", "monthly_inr": round(base_exp * 0.12)},
        {"category": "Helper Wages & Maintenance", "monthly_inr": round(base_exp * 0.10)},
    ]

    monthly_profit = monthly_revenue - monthly_expenses
    margin_pct = round((monthly_profit / monthly_revenue) * 100.0, 1) if monthly_revenue > 0 else 0.0
    payback_months = (
        max(1, math.ceil(initial_investment / monthly_profit)) if monthly_profit > 0 else None
    )

    revenue_model = {
        "current_monthly_revenue_inr": monthly_revenue,
        "projected_month_6_revenue_inr": round(monthly_revenue * 1.18),
        "projected_month_12_revenue_inr": round(monthly_revenue * 1.35),
        "operating_margin_pct": margin_pct,
        "estimated_payback_months": payback_months,
        "pricing_guidance": (
            f"Target gross margin of {matched.typical_margin_pct}% across primary offerings "
            "while keeping fast-moving daily staples competitively priced."
        ),
    }

    marketing_strategy = {
        "channels": matched.marketing_channels,
        "local_positioning": f"Position {title} as a reliable, transparent neighborhood enterprise in {location}.",
        "retention_tactic": "Use digital UPI receipts and weekly repeat-customer reminders for seasonal stock.",
    }

    advisory_summary = {
        "overview": (
            f"{title} ({business_category}) in {location} with planned capital of "
            f"INR {int(initial_investment):,} (Equipment baseline: INR {equipment_total:,}, "
            f"Working-capital buffer: INR {int(working_capital):,}). Goal: {goals or 'Sustainable profitability'}."
        ),
        "performance": (
            f"Current monthly surplus is INR {int(monthly_profit):,} ({margin_pct}% margin)."
            if monthly_profit >= 0
            else f"Current monthly deficit of INR {int(abs(monthly_profit)):,} requires immediate cost control."
        ),
        "opportunities": [
            f"Leverage {district or location} local demand patterns: {matched.demand_drivers}",
            "Digitize daily supplier and UPI sales logs to build formal bank credit eligibility.",
            "Evaluate Central/State schemes (PM MUDRA / PMEGP / PMFME) to reduce debt interest.",
        ],
        "financial_recommendations": [
            f"Maintain an operating cash reserve of at least INR {int(round(base_exp * 1.5)):,} (1.5x monthly expenses).",
            "Separate personal household drawings from daily business cash register entries.",
            "Review slow-moving inventory every 14 days to free locked working capital.",
        ],
        "market_demand": (
            f"In {state or location}, {business_category} demand peaks during harvest and festival cycles. "
            f"Mitigate '{challenges or 'cash-flow volatility'}' by pre-booking wholesale stock 3 weeks early."
        ),
        "improvements": [
            "Standardize supplier invoices and batch margin tracking.",
            "Prepare masked KYC and Udyam registration for institutional lenders.",
        ],
        "action_plan": [
            {"timeline": "Weeks 1-2", "action": "Audit top 5 expense categories and finalize vendor quotes."},
            {"timeline": "Weeks 3-4", "action": "Set up daily digital ledger and separate business cash box."},
            {"timeline": "Month 2", "action": "Apply for suitable bank/government working-capital scheme."},
            {"timeline": "Month 3", "action": "Compare actual vs planned monthly margin and adjust pricing."},
        ],
    }

    opportunity_scores = score_hyperlocal_opportunities(
        state=state or "Uttar Pradesh",
        district=district or location,
        available_capital_inr=initial_investment,
        preferred_sector=business_category,
    )["opportunities"][:3]

    return {
        "title": title,
        "business_category": business_category,
        "location": location,
        "initial_investment": initial_investment,
        "estimated_monthly_revenue": monthly_revenue,
        "estimated_monthly_expenses": monthly_expenses,
        "estimated_monthly_profit": monthly_profit,
        "payback_months": payback_months,
        "equipment_items": equipment_items,
        "expense_breakdown": expense_breakdown,
        "revenue_model": revenue_model,
        "marketing_strategy": marketing_strategy,
        "advisory_summary": advisory_summary,
        "opportunity_scores": opportunity_scores,
        "is_synthetic_benchmark": True,
    }
