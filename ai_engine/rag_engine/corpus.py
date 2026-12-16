"""Official Indian government scheme reference corpus, text cleaning, and chunking utilities."""

import re
from typing import Any, Dict, List


def clean_document_text(raw_text: str) -> str:
    """Normalize whitespace, strip control chars, and sanitize ingested policy text."""
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", raw_text or "")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def chunk_text(text: str, max_chars: int = 420, overlap: int = 60) -> List[str]:
    """Split cleaned policy text into overlapping semantic chunks."""
    cleaned = clean_document_text(text)
    if not cleaned:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]

    chunks: List[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + max_chars)
        if end < len(cleaned):
            split_at = cleaned.rfind(". ", start + int(max_chars * 0.5), end)
            if split_at != -1:
                end = split_at + 1
        chunks.append(cleaned[start:end].strip())
        if end >= len(cleaned):
            break
        start = max(start + 1, end - overlap)
    return chunks


OFFICIAL_SCHEMES_SEED: List[Dict[str, Any]] = [
    {
        "slug": "pmmy-mudra",
        "name": "Pradhan Mantri MUDRA Yojana (PMMY)",
        "issuing_authority": "Ministry of Finance, Government of India",
        "level": "Central Government",
        "category": "Loan Schemes",
        "sectors": ["Retail", "Kirana", "Dairy", "Food Processing", "Trading", "Services", "Manufacturing"],
        "description": (
            "Provides institutional micro-enterprise credit through scheduled commercial banks, RRBs, "
            "NBFCs, and MFIs for non-corporate, non-farm income-generating micro and small businesses."
        ),
        "benefits": (
            "Collateral-free business loans structured across Shishu, Kishore, and Tarun slabs "
            "under RBI and MUDRA guidelines via partner lending institutions."
        ),
        "eligibility_summary": (
            "Indian citizens with a viable non-farm income-generating micro-enterprise plan who are not "
            "loan defaulters with any bank or financial institution."
        ),
        "required_documents": [
            "Identity and address proof verified via partner bank KYC",
            "Business plan and equipment/working-capital quotation",
            "Last 6 months bank account statement and Udyam registration (if available)",
        ],
        "application_steps": [
            "Prepare concise business revenue, expense, and working-capital plan",
            "Submit request on JanSamarth portal or nearest bank / RRB branch",
            "Complete bank KYC and physical unit appraisal",
        ],
        "official_source_title": "Official PMMY Portal — mudra.org.in",
        "official_url": "https://www.mudra.org.in/",
        "last_verified_date": "2026-12-01",
        "rules": [
            {
                "rule_code": "MUDRA_NON_FARM",
                "description": "Enterprise operates in manufacturing, trading, retail, services, or allied food/dairy processing",
                "rule_type": "sector_match",
                "rule_config": {
                    "allowed_sectors": ["retail", "kirana", "dairy", "food", "trading", "service", "artisan", "agri"],
                },
                "is_mandatory": True,
            },
            {
                "rule_code": "MUDRA_CAPITAL_CAP",
                "description": "Capital requirement aligns with micro/small enterprise working-capital & term slabs",
                "rule_type": "max_investment",
                "rule_config": {"max_inr": 2000000},
                "is_mandatory": False,
            },
        ],
        "source_documents": [
            {
                "title": "PMMY Overview & Loan Categories",
                "url": "https://www.mudra.org.in/",
                "content": (
                    "Pradhan Mantri MUDRA Yojana (PMMY) extends institutional finance to non-corporate, "
                    "non-farm micro and small enterprises such as village kirana stores, small dairy units, "
                    "tailoring workshops, repair shops, and food processing units. Loans are processed without "
                    "collateral security requirements through partner commercial banks, Regional Rural Banks, "
                    "Small Finance Banks, and NBFCs. Required documents typically include bank KYC, quotations "
                    "for equipment or stock, bank passbook/statements, and enterprise location proof. Applicants "
                    "can initiate applications via the national JanSamarth portal or bank branches."
                ),
            }
        ],
    },
    {
        "slug": "pmegp-kvic",
        "name": "Prime Minister's Employment Generation Programme (PMEGP)",
        "issuing_authority": "Ministry of MSME (Implemented via KVIC / KVIB / DIC)",
        "level": "Central Government",
        "category": "Subsidy Schemes",
        "sectors": ["Food Processing", "Manufacturing", "Dairy", "Agri Processing", "Rural Services", "Textiles"],
        "description": (
            "Credit-linked subsidy scheme supporting new self-employment micro-enterprises in manufacturing "
            "and service sectors across rural and urban districts."
        ),
        "benefits": (
            "Capital margin-money subsidy on bank-sanctioned project costs, with higher rural and "
            "special-category subsidy provisions subject to prevailing KVIC guidelines."
        ),
        "eligibility_summary": (
            "Entrepreneurs aged 18 years or older setting up a new viable manufacturing or service enterprise; "
            "educational criteria apply above specific project-cost thresholds per KVIC rules."
        ),
        "required_documents": [
            "Detailed Project Report (DPR) with machinery and working capital",
            "Rural area certificate / special category certificate (if applicable)",
            "Educational qualification certificate and Aadhaar-based KYC",
            "Udyam / EDP training declaration",
        ],
        "application_steps": [
            "Submit online DPR application on the official KVIC PMEGP e-Portal",
            "Screening by District Level Task Force Committee / nodal agency",
            "Bank loan appraisal and mandatory Entrepreneurship Development Programme (EDP) training",
        ],
        "official_source_title": "KVIC PMEGP e-Portal — kviconline.gov.in",
        "official_url": "https://www.kviconline.gov.in/pmegpeportal/",
        "last_verified_date": "2026-12-01",
        "rules": [
            {
                "rule_code": "PMEGP_SECTOR",
                "description": "New project in eligible manufacturing, food processing, dairy/agro-allied, or service sector",
                "rule_type": "sector_match",
                "rule_config": {
                    "allowed_sectors": ["food", "manufact", "dairy", "agri", "service", "spice", "mill", "artisan"],
                },
                "is_mandatory": True,
            },
            {
                "rule_code": "PMEGP_NEW_OR_EXPANSION",
                "description": "Project cost fits PMEGP micro-enterprise ceiling Norms",
                "rule_type": "max_investment",
                "rule_config": {"max_inr": 5000000},
                "is_mandatory": False,
            },
        ],
        "source_documents": [
            {
                "title": "KVIC PMEGP Rural Micro-Enterprise Guidelines",
                "url": "https://www.kviconline.gov.in/pmegpeportal/",
                "content": (
                    "PMEGP is administered by the Ministry of MSME through KVIC at the national level and "
                    "KVIBs and District Industries Centres at the state level. It helps establish new micro "
                    "enterprises by combining bank term credit with government margin-money subsidy. Rural "
                    "applicants receive priority margin-money support compared to urban areas, and women, "
                    "SC/ST, OBC, minority, and hill/border entrepreneurs qualify as special categories under "
                    "KVIC guidelines. Beneficiaries complete mandatory EDP training before subsidy adjustment."
                ),
            }
        ],
    },
    {
        "slug": "pm-vishwakarma",
        "name": "PM Vishwakarma Scheme",
        "issuing_authority": "Ministry of MSME, Government of India",
        "level": "Central Government",
        "category": "Training Schemes",
        "sectors": ["Artisan", "Tailoring", "Carpentry", "Pottery", "Handicraft", "Blacksmithing"],
        "description": (
            "Supports traditional artisans and craftspeople engaged with hands and tools through recognition, "
            "skill upgradation, toolkit incentives, digital transaction incentives, and credit support."
        ),
        "benefits": (
            "Skill verification training with daily stipend, toolkit e-voucher support, marketing assistance, "
            "and collateral-free concessional enterprise credit linkage per official terms."
        ),
        "eligibility_summary": (
            "Self-employed artisans and craftspeople aged 18+ working in 18 notified traditional trades "
            "such as tailoring, carpentry, pottery, blacksmithing, cobbling, and basket weaving."
        ),
        "required_documents": [
            "Identity & mobile-linked verification at Common Service Centre (CSC)",
            "Active bank account details for Direct Benefit Transfer",
            "Family-based trade declaration verified by Gram Panchayat / ULB",
        ],
        "application_steps": [
            "Register biometric e-KYC through an authorized Common Service Centre (CSC)",
            "Three-stage verification via Gram Panchayat, District Committee, and Screening Committee",
            "Complete basic skill training prior to toolkit voucher and loan linkage",
        ],
        "official_source_title": "PM Vishwakarma Portal — pmvishwakarma.gov.in",
        "official_url": "https://pmvishwakarma.gov.in/",
        "last_verified_date": "2026-12-01",
        "rules": [
            {
                "rule_code": "VISHWAKARMA_TRADE",
                "description": "Self-employed artisan or traditional rural craft enterprise",
                "rule_type": "sector_match",
                "rule_config": {
                    "allowed_sectors": ["artisan", "tailor", "craft", "carpen", "potter", "handloom", "weav"],
                },
                "is_mandatory": True,
            },
        ],
        "source_documents": [
            {
                "title": "PM Vishwakarma Eligibility & Toolkit Benefits",
                "url": "https://pmvishwakarma.gov.in/",
                "content": (
                    "PM Vishwakarma empowers traditional rural artisans working with hands and tools across "
                    "notified trades including darzi (tailor), badhai (carpenter), kumhar (potter), lohar, "
                    "goldsmith, and bamboo artisans. Registration is routed through Common Service Centres (CSCs) "
                    "followed by Gram Panchayat verification. Enrolled artisans receive PM Vishwakarma Certificate "
                    "and ID card, basic and advanced skill training, toolkit incentive vouchers, digital UPI "
                    "cashback incentives, and collateral-free enterprise credit tranches through partner banks."
                ),
            }
        ],
    },
    {
        "slug": "stand-up-india",
        "name": "Stand-Up India Scheme",
        "issuing_authority": "Department of Financial Services, Ministry of Finance",
        "level": "Central Government",
        "category": "Financial Assistance",
        "sectors": ["Food Processing", "Dairy", "Agri Processing", "Retail", "Services", "Manufacturing"],
        "description": (
            "Facilitates bank term and working-capital loans between Rs 10 lakh and Rs 1 crore for greenfield "
            "enterprises led by Scheduled Caste, Scheduled Tribe, or Woman entrepreneurs."
        ),
        "benefits": (
            "Composite bank term loan and working-capital facility supported by Credit Guarantee Fund for "
            "Stand-Up India (CGFSI) coverage and handholding support."
        ),
        "eligibility_summary": (
            "Woman and/or SC/ST entrepreneurs above 18 years launching a first-time (greenfield) non-individual "
            "or proprietary enterprise with at least 51% shareholding/controlling stake."
        ),
        "required_documents": [
            "Detailed project report and greenfield enterprise declaration",
            "Woman / SC / ST promoter ownership & KYC documents",
            "Enterprise premises proof, quotations, and bank statements",
        ],
        "application_steps": [
            "Apply online on Stand-Up Mitra or JanSamarth portal",
            "Engage Lead District Manager (LDM) or DIC handholding center if DPR help is needed",
            "Complete scheduled commercial bank credit appraisal & guarantee coverage",
        ],
        "official_source_title": "Stand-Up Mitra — standupmitra.in",
        "official_url": "https://www.standupmitra.in/",
        "last_verified_date": "2026-12-01",
        "rules": [
            {
                "rule_code": "STANDUP_PRIORITY_FOUNDER",
                "description": "Enterprise promoted by Woman and/or SC/ST entrepreneur (or SHG women collective)",
                "rule_type": "demographic_or_priority",
                "rule_config": {"requires_any_flag": ["is_woman_owned", "is_sc_st", "shg_member"]},
                "is_mandatory": False,
            },
            {
                "rule_code": "STANDUP_SECTOR",
                "description": "Manufacturing, trading, retail, services, or agri-allied greenfield business",
                "rule_type": "sector_match",
                "rule_config": {
                    "allowed_sectors": ["food", "dairy", "agri", "retail", "service", "manufact", "trading"],
                },
                "is_mandatory": True,
            },
        ],
        "source_documents": [
            {
                "title": "Stand-Up India Greenfield Enterprise Credit Guidelines",
                "url": "https://www.standupmitra.in/",
                "content": (
                    "Stand-Up India connects Scheduled Caste, Scheduled Tribe, and Women entrepreneurs with "
                    "scheduled commercial bank branches to finance greenfield enterprises in manufacturing, "
                    "services, trading, and activities allied to agriculture such as dairy, poultry, spice "
                    "processing, and cold-storage trading. Borrowers must not be in default to any bank and "
                    "must hold at least 51% controlling stake in non-individual enterprises. Applications can "
                    "be lodged via the Stand-Up Mitra portal with handholding support from Lead District Managers."
                ),
            }
        ],
    },
    {
        "slug": "pmfme-food-processing",
        "name": "PM Formalisation of Micro Food Processing Enterprises (PMFME)",
        "issuing_authority": "Ministry of Food Processing Industries (MoFPI) & State Nodal Agencies",
        "level": "State Government",
        "category": "Subsidy Schemes",
        "sectors": ["Food Processing", "Dairy", "Spice Packaging", "Grain Milling", "Agri Processing"],
        "description": (
            "Provides financial, technical, and business support for upgradation of existing or new "
            "micro food processing enterprises, SHGs, and Farmer Producer Organizations (FPOs), aligned "
            "with One-District-One-Product (ODOP) value chains."
        ),
        "benefits": (
            "Credit-linked capital subsidy for equipment/machinery upgradation, seed capital support for "
            "SHG members, and branding/FSSAI compliance assistance."
        ),
        "eligibility_summary": (
            "Individual micro food processors, Self-Help Group members, FPOs, or rural cooperatives "
            "with fewer than 10 workers aligned with local agri/food processing value chains."
        ),
        "required_documents": [
            "Udyam registration or SHG/FPO resolution",
            "Machinery & packaging vendor quotation",
            "FSSAI registration/application and bank passbook",
        ],
        "application_steps": [
            "Connect with District Resource Person (DRP) appointed by State Nodal Agency",
            "Upload DPR and vendor quotations on the official MoFPI PMFME portal",
            "Complete bank appraisal, loan sanction, and subsidy claim inspection",
        ],
        "official_source_title": "MoFPI PMFME Portal — pmfme.mofpi.gov.in",
        "official_url": "https://pmfme.mofpi.gov.in/",
        "last_verified_date": "2026-12-01",
        "rules": [
            {
                "rule_code": "PMFME_FOOD_SECTOR",
                "description": "Operates in food processing, dairy value addition, spice/grain milling, or agri-processing",
                "rule_type": "sector_match",
                "rule_config": {
                    "allowed_sectors": ["food", "dairy", "spice", "mill", "agri", "honey", "oil"],
                },
                "is_mandatory": True,
            },
            {
                "rule_code": "PMFME_MICRO_WORKFORCE",
                "description": "Micro-enterprise workforce scale (under 15 employees for rural micro units)",
                "rule_type": "max_employees",
                "rule_config": {"max_employees": 15},
                "is_mandatory": False,
            },
        ],
        "source_documents": [
            {
                "title": "PMFME Micro Food Processing & ODOP Support Framework",
                "url": "https://pmfme.mofpi.gov.in/",
                "content": (
                    "PMFME under the Ministry of Food Processing Industries supports micro food processors, "
                    "dairy value-addition units, spice grinding units, millet processing cooperatives, and "
                    "rural Self-Help Groups. Benefits include credit-linked capital subsidy on eligible machinery "
                    "up to scheme limits, District Resource Person (DRP) handholding for preparing bankable DPRs, "
                    "FSSAI and GST onboarding guidance, and packaging/branding assistance under ODOP."
                ),
            }
        ],
    },
    {
        "slug": "day-nrlm-shg",
        "name": "Deendayal Antyodaya Yojana — NRLM Women SHG Enterprise Support",
        "issuing_authority": "Ministry of Rural Development & State Rural Livelihood Missions",
        "level": "State Government",
        "category": "Financial Assistance",
        "sectors": ["Dairy", "Handicraft", "Food Processing", "Retail", "Tailoring", "Agri Allied"],
        "description": (
            "Supports rural women Self-Help Groups (SHGs) and micro-entrepreneurs via Revolving Fund, "
            "Community Investment Fund (CIF), interest subvention, and village enterprise mentorship."
        ),
        "benefits": (
            "Low-cost group/micro-enterprise working capital through SHG bank linkage, Revolving Fund, "
            "and Start-up Village Entrepreneurship Programme (SVEP) mentoring where active."
        ),
        "eligibility_summary": (
            "Rural women entrepreneurs who are active members of recognized Self-Help Groups (SHGs) "
            "enrolled with the State Rural Livelihood Mission (SRLM)."
        ),
        "required_documents": [
            "SHG membership register / Village Organization resolution",
            "Bank linkage passbook & Aadhaar-seeded savings account",
            "Micro-enterprise activity plan reviewed by Block SRLM staff",
        ],
        "application_steps": [
            "Present business requirement during weekly SHG / Village Organization meeting",
            "Submit SHG resolution & activity plan to Block Mission Management Unit (BMMU)",
            "Receive CIF / bank-linkage disbursement and SVEP CRP mentorship",
        ],
        "official_source_title": "DAY-NRLM Official Portal — aajeevika.gov.in",
        "official_url": "https://aajeevika.gov.in/",
        "last_verified_date": "2026-12-01",
        "rules": [
            {
                "rule_code": "NRLM_SHG_PRIORITY",
                "description": "Rural women entrepreneur or Self-Help Group (SHG) member",
                "rule_type": "demographic_or_priority",
                "rule_config": {"requires_any_flag": ["is_woman_owned", "shg_member"]},
                "is_mandatory": False,
            },
        ],
        "source_documents": [
            {
                "title": "DAY-NRLM & SVEP Rural Livelihoods Guidance",
                "url": "https://aajeevika.gov.in/",
                "content": (
                    "DAY-NRLM implemented via State Rural Livelihood Missions (such as UP SRLM, WBSRLM Anandadhara, "
                    "and Jeevika) mobilizes rural women into Self-Help Groups and federations. Active SHGs access "
                    "Revolving Fund, Community Investment Fund (CIF), collateral-free SHG bank credit linkage, and "
                    "interest subvention. Under SVEP, Community Resource Persons assist village entrepreneurs with "
                    "bookkeeping, market linkage, and micro-enterprise feasibility plans."
                ),
            }
        ],
    },
]
