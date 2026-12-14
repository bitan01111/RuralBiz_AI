import { SAMPLE_GOVERNMENT_SCHEMES, type GovernmentScheme } from "@/data/mockData";

export interface SchemeCitation {
  sourceTitle: string;
  issuingDepartment: string;
  sourceUrl: string;
}

export interface SchemeRagAnswer {
  answer: string;
  isMockRag: true;
  citations: SchemeCitation[];
}

export function filterGovernmentSchemes(params: {
  query: string;
  level: string;
  category: string;
}): GovernmentScheme[] {
  const q = params.query.trim().toLowerCase();
  return SAMPLE_GOVERNMENT_SCHEMES.filter((scheme) => {
    const matchesLevel = params.level === "All" || scheme.level === params.level;
    const matchesCategory = params.category === "All" || scheme.category === params.category;
    if (!matchesLevel || !matchesCategory) return false;
    if (!q) return true;
    return (
      scheme.name.toLowerCase().includes(q) ||
      scheme.department.toLowerCase().includes(q) ||
      scheme.description.toLowerCase().includes(q) ||
      scheme.businessTypes.some((b) => b.toLowerCase().includes(q))
    );
  });
}

/**
 * Frontend demonstration RAG response simulator.
 * Clearly cites reference sources and notes that live pgvector + LLM backend is not yet connected.
 */
export function querySchemeAssistantDemo(question: string): SchemeRagAnswer {
  const q = question.toLowerCase();
  let matched = SAMPLE_GOVERNMENT_SCHEMES.slice(0, 2);

  if (q.includes("document") || q.includes("kyc") || q.includes("paper")) {
    return {
      isMockRag: true,
      answer:
        "Reference Prototype Response (RAG backend pending): Across major rural micro-enterprise schemes, commonly requested documents include masked/verified bank KYC, a concise project or working-capital plan, bank account statements, and Udyam or Gram Panchayat trade confirmation where applicable. Always confirm the exact checklist on the official portal before submitting.",
      citations: [
        {
          sourceTitle: "Official PMMY Portal",
          issuingDepartment: "Ministry of Finance, Government of India",
          sourceUrl: "https://www.mudra.org.in/",
        },
        {
          sourceTitle: "KVIC PMEGP e-Portal",
          issuingDepartment: "Ministry of MSME (KVIC)",
          sourceUrl: "https://www.kviconline.gov.in/pmegpeportal/",
        },
      ],
    };
  }

  if (q.includes("artisan") || q.includes("vishwakarma") || q.includes("craft")) {
    matched = SAMPLE_GOVERNMENT_SCHEMES.filter((s) => s.id === "pm-vishwakarma");
  } else if (q.includes("woman") || q.includes("women") || q.includes("stand-up")) {
    matched = SAMPLE_GOVERNMENT_SCHEMES.filter((s) => s.id === "stand-up-india");
  } else if (q.includes("food") || q.includes("subsidy") || q.includes("pmegp")) {
    matched = SAMPLE_GOVERNMENT_SCHEMES.filter(
      (s) => s.id === "pmegp-kvic" || s.id === "state-odop-fme",
    );
  }

  return {
    isMockRag: true,
    answer: `Reference Prototype Response (RAG backend pending): Based on your query, you may review ${matched.map((m) => m.name).join(" and ")}. Final eligibility, subsidy percentages, and deadlines depend on official scheme rules and bank/nodal appraisal—verify directly on the cited government portals below.`,
    citations: matched.map((m) => ({
      sourceTitle: m.officialSourceTitle,
      issuingDepartment: m.department,
      sourceUrl: m.officialUrl,
    })),
  };
}
