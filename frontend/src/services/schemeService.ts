import type { GovernmentScheme } from "@/data/mockData";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface SchemeCitation {
  schemeName?: string;
  sourceTitle: string;
  issuingDepartment: string;
  sourceUrl: string;
  eligibilityConditions?: string;
  benefits?: string;
  requiredDocuments?: string[];
  lastVerifiedDate?: string;
  relevanceScore?: number;
}

export interface SchemeRagAnswer {
  answer: string;
  isMockRag: boolean;
  blocked?: boolean;
  groundingNotice?: string;
  embeddingModel?: string;
  citations: SchemeCitation[];
  matchedSchemes?: {
    name: string;
    match_score: number;
    eligibility_status: string;
  }[];
}

export interface EligibilityMatchResult {
  scheme_id: string;
  slug: string;
  name: string;
  issuing_authority: string;
  level: string;
  category: string;
  match_score: number;
  eligibility_status: string;
  matched_reasons: string[];
  conditions_to_verify: string[];
  benefits: string;
  required_documents: string[];
  official_source_title: string;
  official_url: string;
  last_verified_date: string;
  disclaimer: string;
}

interface BackendSchemeDto {
  id: string;
  slug: string;
  name: string;
  issuing_authority: string;
  level: "Central Government" | "State Government";
  category:
    | "Loan Schemes"
    | "Subsidy Schemes"
    | "Training Schemes"
    | "Financial Assistance";
  sectors: string[];
  description: string;
  benefits: string;
  eligibility_summary: string;
  required_documents: string[];
  application_steps: string[];
  official_source_title: string;
  official_url: string;
  last_verified_date: string;
  chunk_count: number;
}

interface BackendRagResponseDto {
  blocked: boolean;
  blocked_rules: string[];
  answer: string;
  citations: {
    scheme_name: string;
    source_title: string;
    issuing_authority: string;
    official_url: string;
    eligibility_conditions: string;
    benefits: string;
    required_documents: string[];
    last_verified_date: string;
    relevance_score: number;
  }[];
  matched_schemes: {
    name: string;
    match_score: number;
    eligibility_status: string;
  }[];
  grounding_notice: string;
  embedding_model: string;
}

export async function fetchBackendSchemes(params: {
  query: string;
  level: string;
  category: string;
}): Promise<GovernmentScheme[] | null> {
  try {
    const qs = new URLSearchParams();
    if (params.query.trim()) qs.set("q", params.query.trim());
    if (params.level !== "All") qs.set("level", params.level);
    if (params.category !== "All") qs.set("category", params.category);

    const res = await fetch(`${API_BASE}/schemes?${qs.toString()}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as BackendSchemeDto[];
    return rows.map((s) => ({
      id: s.id,
      name: s.name,
      department: s.issuing_authority,
      level: s.level,
      category: s.category,
      businessTypes: s.sectors,
      description: s.description,
      eligibilityCriteria: [s.eligibility_summary],
      financialBenefits: s.benefits,
      requiredDocuments: s.required_documents,
      applicationProcess: s.application_steps,
      officialSourceTitle: s.official_source_title,
      officialUrl: s.official_url,
      lastVerifiedLabel: `Last Verified: ${s.last_verified_date} (${s.chunk_count} indexed RAG chunks)`,
    }));
  } catch {
    return null;
  }
}

export async function checkSchemeEligibilityApi(
  accessToken: string,
  payload: {
    business_id?: string | null;
    business_category?: string;
    initial_investment?: number;
    employees?: number;
    is_woman_owned?: boolean;
    is_sc_st?: boolean;
    shg_member?: boolean;
  },
): Promise<EligibilityMatchResult[]> {
  const res = await fetch(`${API_BASE}/schemes/eligibility-check`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as EligibilityMatchResult[];
}

export async function querySchemeRagApi(
  accessToken: string,
  payload: {
    question: string;
    business_id?: string | null;
    is_woman_owned?: boolean;
    is_sc_st?: boolean;
    shg_member?: boolean;
  },
): Promise<SchemeRagAnswer> {
  const res = await fetch(`${API_BASE}/schemes/rag/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as BackendRagResponseDto;
  return {
    isMockRag: false,
    blocked: data.blocked,
    answer: data.answer,
    groundingNotice: data.grounding_notice,
    embeddingModel: data.embedding_model,
    matchedSchemes: data.matched_schemes,
    citations: data.citations.map((c) => ({
      schemeName: c.scheme_name,
      sourceTitle: c.source_title,
      issuingDepartment: c.issuing_authority,
      sourceUrl: c.official_url,
      eligibilityConditions: c.eligibility_conditions,
      benefits: c.benefits,
      requiredDocuments: c.required_documents,
      lastVerifiedDate: c.last_verified_date,
      relevanceScore: c.relevance_score,
    })),
  };
}
