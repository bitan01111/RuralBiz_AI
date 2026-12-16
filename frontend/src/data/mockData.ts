export interface MonthlyLedgerPoint {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
  cashBalance: number;
}

export interface RevenueCategorySlice {
  name: string;
  value: number;
  color: string;
}

export interface ExpenseBreakdownItem {
  category: string;
  amount: number;
  sharePct: number;
}

export interface ActivityLogItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  category: "document" | "profile" | "finance" | "scheme";
}

export interface GovernmentScheme {
  id: string;
  name: string;
  department: string;
  level: "Central Government" | "State Government";
  category: "Loan Schemes" | "Subsidy Schemes" | "Training Schemes" | "Financial Assistance";
  businessTypes: string[];
  description: string;
  eligibilityCriteria: string[];
  financialBenefits: string;
  requiredDocuments: string[];
  applicationProcess: string[];
  officialSourceTitle: string;
  officialUrl: string;
  lastVerifiedLabel: string;
}

export interface DocumentRecord {
  id: string;
  name: string;
  docType: string;
  uploadDate: string;
  status: "Pending" | "Processing" | "Verified" | "Rejected";
  fileSizeKb: number;
  recordHash: string;
  transactionHash: string;
  network: string;
  verifiedBy: string;
  auditTrail: { timestamp: string; event: string; actor: string }[];
  intelligence?: {
    ocrStatus: string;
    predictedDocType?: string;
    confidence?: number;
    extractedFields?: Record<string, unknown>;
    missingFields?: string[];
    expiryAlert?: string;
    expiresAt?: string | null;
    piiRedacted?: boolean;
  };
}

export const DEMO_BUSINESS_SUMMARY = {
  businessName: "Annapurna Kirana & Agri Supply",
  ownerName: "Kavita Devi",
  category: "Rural Retail & Agri Inputs",
  location: "Barabanki District, Uttar Pradesh",
  monthlyRevenue: 145000,
  monthlyExpenses: 102500,
  estimatedProfit: 42500,
  riskScore: 28,
  riskCategory: "Low" as const,
};

export const DEMO_MONTHLY_LEDGER: MonthlyLedgerPoint[] = [
  { month: "Jul", revenue: 112000, expenses: 84000, profit: 28000, cashBalance: 64000 },
  { month: "Aug", revenue: 118500, expenses: 86500, profit: 32000, cashBalance: 96000 },
  { month: "Sep", revenue: 126000, expenses: 91000, profit: 35000, cashBalance: 131000 },
  { month: "Oct", revenue: 138000, expenses: 97000, profit: 41000, cashBalance: 172000 },
  { month: "Nov", revenue: 134500, expenses: 98500, profit: 36000, cashBalance: 208000 },
  { month: "Dec", revenue: 145000, expenses: 102500, profit: 42500, cashBalance: 250500 },
];

export const DEMO_REVENUE_DISTRIBUTION: RevenueCategorySlice[] = [
  { name: "Daily Groceries & Staples", value: 68000, color: "#218653" },
  { name: "Seeds & Agri Inputs", value: 42000, color: "#10243A" },
  { name: "Dairy & Fresh Produce", value: 23000, color: "#2563EB" },
  { name: "Packaged Rural Goods", value: 12000, color: "#D97706" },
];

export const DEMO_EXPENSE_BREAKDOWN: ExpenseBreakdownItem[] = [
  { category: "Wholesale Inventory Restocking", amount: 74000, sharePct: 72 },
  { category: "Shop Rent & Utilities", amount: 11500, sharePct: 11 },
  { category: "Local Transport & Freight", amount: 9500, sharePct: 9 },
  { category: "Helper Wages & Packaging", amount: 7500, sharePct: 8 },
];

export const DEMO_RECENT_ACTIVITIES: ActivityLogItem[] = [
  {
    id: "act-1",
    title: "Document uploaded",
    detail: "Udyam / Business Registration certificate added to verification queue (Demo)",
    timestamp: "14 Dec 2026, 09:40 AM",
    category: "document",
  },
  {
    id: "act-2",
    title: "Financial analysis generated",
    detail: "December cash-flow and margin summary refreshed in INR ledger (Demo)",
    timestamp: "13 Dec 2026, 04:15 PM",
    category: "finance",
  },
  {
    id: "act-3",
    title: "Government scheme viewed",
    detail: "Reviewed Pradhan Mantri MUDRA Yojana reference checklist",
    timestamp: "12 Dec 2026, 02:20 PM",
    category: "scheme",
  },
  {
    id: "act-4",
    title: "Business profile updated",
    detail: "Updated seasonal inventory category and district preferences",
    timestamp: "10 Dec 2026, 11:05 AM",
    category: "profile",
  },
];

export const DEMO_AI_INSIGHTS = [
  {
    id: "ins-1",
    tone: "warning" as const,
    title: "Wholesale restocking costs rose 4.1% month-over-month",
    description:
      "Compare bulk mandi supplier quotes for pulses and edible oil to protect your 29.3% gross margin (Illustrative Insight).",
  },
  {
    id: "ins-2",
    tone: "success" as const,
    title: "Monthly business revenue maintains a steady upward trend",
    description:
      "Revenue grew from ₹1,12,000 in July to ₹1,45,000 in December across core staple categories (Sample Data).",
  },
  {
    id: "ins-3",
    tone: "info" as const,
    title: "Review eligible government working-capital schemes",
    description:
      "Micro-retailers seeking inventory expansion can review PM MUDRA Shishu/Kishore official guidelines before borrowing informally.",
  },
  {
    id: "ins-4",
    tone: "navy" as const,
    title: "Prepare seasonal stock ahead of harvest demand",
    description:
      "Reserve ₹18,000–₹25,000 working capital buffer for high-turnover agri-input and festival staple demand.",
  },
];

export const SAMPLE_GOVERNMENT_SCHEMES: GovernmentScheme[] = [
  {
    id: "pmmy-mudra",
    name: "Pradhan Mantri MUDRA Yojana (PMMY)",
    department: "Ministry of Finance, Government of India",
    level: "Central Government",
    category: "Loan Schemes",
    businessTypes: ["Retail Shop", "Dairy", "Food Processing", "Trading", "Services"],
    description:
      "Provides institutional credit access through partner banks, NBFCs, and MFIs for non-corporate, non-farm micro and small enterprises (Illustrative Summary).",
    eligibilityCriteria: [
      "Indian citizen with a viable non-farm income-generating micro-enterprise plan",
      "Applicant should not be a defaulter to any bank or financial institution",
      "Verify Shishu / Kishore / Tarun loan slab rules directly with lender bank",
    ],
    financialBenefits:
      "Collateral-free micro-enterprise credit slabs as per prevailing RBI/MUDRA guidelines (verify active ceiling on official portal).",
    requiredDocuments: [
      "Identity & address proof (masked/verified through bank KYC)",
      "Business plan or equipment quotation",
      "Bank account statements & existing enterprise registration if applicable",
    ],
    applicationProcess: [
      "Prepare a concise business plan and estimated working-capital requirement",
      "Apply via JanSamarth portal or nearest scheduled commercial bank / RRB branch",
      "Complete bank KYC and physical enterprise verification",
    ],
    officialSourceTitle: "Official PMMY Portal — mudra.org.in",
    officialUrl: "https://www.mudra.org.in/",
    lastVerifiedLabel: "Reference Entry (Verify live terms on official portal)",
  },
  {
    id: "pmegp-kvic",
    name: "Prime Minister's Employment Generation Programme (PMEGP)",
    department: "Ministry of MSME (Implemented via KVIC / DIC)",
    level: "Central Government",
    category: "Subsidy Schemes",
    businessTypes: ["Food Processing", "Manufacturing", "Dairy", "Rural Services"],
    description:
      "Credit-linked subsidy program supporting new self-employment micro-enterprises in rural and urban areas across manufacturing and service sectors (Illustrative Summary).",
    eligibilityCriteria: [
      "Individual entrepreneurs aged 18+ setting up new eligible projects",
      "Minimum educational qualification rules apply above specific project cost thresholds",
      "Confirm current margin-money subsidy percentage by rural/special category on KVIC portal",
    ],
    financialBenefits:
      "Margin money subsidy on bank-financed project cost subject to official KVIC rural/category norms.",
    requiredDocuments: [
      "Project report with machinery & working-capital breakdown",
      "Rural area / caste / special category certificate where applicable",
      "Educational qualification and EDP training readiness",
    ],
    applicationProcess: [
      "Submit online application on the official KVIC PMEGP e-Portal",
      "Attend District Level Task Force / bank appraisal screening",
      "Complete mandatory Entrepreneurship Development Programme (EDP) training",
    ],
    officialSourceTitle: "KVIC PMEGP e-Portal — kviconline.gov.in",
    officialUrl: "https://www.kviconline.gov.in/pmegpeportal/",
    lastVerifiedLabel: "Reference Entry (Verify live terms on official portal)",
  },
  {
    id: "pm-vishwakarma",
    name: "PM Vishwakarma Scheme",
    department: "Ministry of MSME, Government of India",
    level: "Central Government",
    category: "Training Schemes",
    businessTypes: ["Artisan", "Tailoring", "Carpentry", "Pottery", "Handicraft"],
    description:
      "Supports traditional rural artisans and craftspeople with skill upgradation, toolkit support, digital enablement, and credit linkage (Illustrative Summary).",
    eligibilityCriteria: [
      "Artisans and craftspeople working with hands and tools in covered traditional trades",
      "Self-employed individuals meeting family-based registration rules",
      "Verify exact covered trade list and credit terms on official PM Vishwakarma portal",
    ],
    financialBenefits:
      "Skill training stipend, toolkit voucher support, and concessional enterprise credit linkage per official guidelines.",
    requiredDocuments: [
      "Identity & mobile-linked verification at CSC center",
      "Bank account details for DBT linkage",
      "Trade declaration verified via Gram Panchayat / Urban Local Body",
    ],
    applicationProcess: [
      "Register through an authorized Common Service Centre (CSC)",
      "Complete Gram Panchayat and District Implementation Committee verification",
      "Attend basic skill verification training before toolkit/credit disbursement",
    ],
    officialSourceTitle: "PM Vishwakarma Portal — pmvishwakarma.gov.in",
    officialUrl: "https://pmvishwakarma.gov.in/",
    lastVerifiedLabel: "Reference Entry (Verify live terms on official portal)",
  },
  {
    id: "stand-up-india",
    name: "Stand-Up India Scheme",
    department: "Department of Financial Services, Ministry of Finance",
    level: "Central Government",
    category: "Financial Assistance",
    businessTypes: ["Food Processing", "Dairy", "Agri Processing", "Retail Shop", "Services"],
    description:
      "Facilitates bank loans for greenfield enterprises in manufacturing, services, agri-allied activities, or trading led by SC/ST and women entrepreneurs (Illustrative Summary).",
    eligibilityCriteria: [
      "SC/ST and/or Women entrepreneurs above 18 years of age",
      "Applicable to greenfield (first-time) enterprise ventures",
      "Verify active interest rates, margin money, and guarantee cover with participating bank",
    ],
    financialBenefits:
      "Composite bank term loan & working capital facility per official Stand-Up India guidelines.",
    requiredDocuments: [
      "Detailed project report and greenfield enterprise declaration",
      "KYC & category/women ownership documentation",
      "Premises proof and bank account statements",
    ],
    applicationProcess: [
      "Apply online through the Stand-Up Mitra portal or JanSamarth",
      "Consult Lead District Manager (LDM) or bank branch for handholding",
      "Complete credit appraisal and guarantee coverage enrollment",
    ],
    officialSourceTitle: "Stand-Up Mitra — standupmitra.in",
    officialUrl: "https://www.standupmitra.in/",
    lastVerifiedLabel: "Reference Entry (Verify live terms on official portal)",
  },
  {
    id: "state-odop-fme",
    name: "State Rural Micro Food Processing Support (PMFME / State Cell)",
    department: "State Directorate of Horticulture & Food Processing",
    level: "State Government",
    category: "Subsidy Schemes",
    businessTypes: ["Food Processing", "Dairy", "Spice Packaging", "Grain Milling"],
    description:
      "Supports rural Self-Help Groups (SHGs), FPOs, and micro food processors with packaging, branding, and equipment modernization (Illustrative Summary).",
    eligibilityCriteria: [
      "Existing or new micro food processing units / SHG members in rural districts",
      "Alignment with District One-District-One-Product (ODOP) priority items where applicable",
      "Check state-specific nodal officer list and active application windows",
    ],
    financialBenefits:
      "Capital investment subsidy and SHG seed capital support as notified by State Nodal Agency.",
    requiredDocuments: [
      "Udyam registration or SHG resolution",
      "Equipment vendor quotation and FSSAI registration readiness",
      "Bank passbook and project cost summary",
    ],
    applicationProcess: [
      "Contact District Resource Person (DRP) via State Agriculture/MSME office",
      "Submit project DPR on PMFME / State portal",
      "Complete bank sanction and subsidy claim verification",
    ],
    officialSourceTitle: "MoFPI PMFME Portal — pmfme.mofpi.gov.in",
    officialUrl: "https://pmfme.mofpi.gov.in/",
    lastVerifiedLabel: "Reference Entry (Verify live terms on official portal)",
  },
];

export const DEMO_DOCUMENTS: DocumentRecord[] = [
  {
    id: "DOC-2026-0141",
    name: "Udyam_Registration_Certificate.pdf",
    docType: "Business Registration Certificate",
    uploadDate: "2026-12-10",
    status: "Verified",
    fileSizeKb: 312,
    recordHash: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    transactionHash: "0xdemo4a9c71e82f019b34d2c6a1109e7f3a8120c994a1f0b2384c6d8e1a2b3c4d",
    network: "Simulated Local Ethereum (Demo)",
    verifiedBy: "District Verifier Queue (Sample)",
    auditTrail: [
      { timestamp: "2026-12-10 10:12", event: "File uploaded & MIME checked", actor: "Entrepreneur" },
      { timestamp: "2026-12-10 10:13", event: "SHA-256 fingerprint generated", actor: "Integrity Service" },
      { timestamp: "2026-12-10 11:04", event: "Human verifier approved metadata", actor: "Verifier #04 (Demo)" },
      { timestamp: "2026-12-10 11:05", event: "Demonstration hash record logged", actor: "Ledger Adapter (Mock)" },
    ],
  },
  {
    id: "DOC-2026-0148",
    name: "Cooperative_Bank_Ledger_Q3.pdf",
    docType: "Bank Statements",
    uploadDate: "2026-12-12",
    status: "Processing",
    fileSizeKb: 648,
    recordHash: "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
    transactionHash: "Pending verification",
    network: "Simulated Local Ethereum (Demo)",
    verifiedBy: "Pending reviewer assignment",
    auditTrail: [
      { timestamp: "2026-12-12 15:20", event: "File uploaded & encrypted at rest (Demo)", actor: "Entrepreneur" },
      { timestamp: "2026-12-12 15:21", event: "OCR & completeness check queued", actor: "Document Queue" },
    ],
  },
  {
    id: "DOC-2026-0152",
    name: "PAN_Business_KYC_Masked.jpg",
    docType: "PAN-Related Business Documentation",
    uploadDate: "2026-12-14",
    status: "Pending",
    fileSizeKb: 204,
    recordHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    transactionHash: "Not anchored yet",
    network: "Simulated Local Ethereum (Demo)",
    verifiedBy: "Awaiting human review",
    auditTrail: [
      { timestamp: "2026-12-14 09:40", event: "Uploaded with masked ID policy", actor: "Entrepreneur" },
    ],
  },
];

export const ADVISOR_BENCHMARK_METRICS = {
  // Used solely to label demo vs live in Advisor/Admin views
  advisorAssignedCount: 14,
  pendingVerificationsCount: 4,
  demoNotice: "Demonstration data for UI evaluation — connect backend APIs for production telemetry.",
};
