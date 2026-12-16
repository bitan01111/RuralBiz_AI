import { ApiError } from "@/lib/api";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface AdvisorInput {
  title?: string;
  businessCategory: string;
  businessLocation: string;
  state?: string;
  district?: string;
  initialInvestment: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  challenges: string;
  goals: string;
}

export interface EquipmentCostItem {
  item: string;
  estimated_cost_inr: number;
}

export interface ExpenseBreakdownRow {
  category: string;
  monthly_inr: number;
}

export interface AdvisorReport {
  id?: string;
  title: string;
  generatedAt: string;
  sourceMode: "api";
  isSyntheticBenchmark: boolean;
  disclaimer: string;
  initialInvestment: number;
  estimatedMonthlyRevenue: number;
  estimatedMonthlyExpenses: number;
  estimatedMonthlyProfit: number;
  paybackMonths: number | null;
  equipmentItems: EquipmentCostItem[];
  expenseBreakdown: ExpenseBreakdownRow[];
  marketingChannels: string[];
  sections: {
    overview: string;
    performance: string;
    opportunities: string[];
    financialRecommendations: string[];
    marketDemand: string;
    improvements: string[];
    actionPlan: { timeline: string; action: string }[];
  };
}

export interface RankedOpportunity {
  opportunity_id: string;
  title: string;
  sector: string;
  fit_score: number;
  min_capital_inr: number;
  recommended_capital_inr: number;
  capital_readiness_note: string;
  estimated_monthly_revenue_inr: number;
  estimated_monthly_profit_inr: number;
  typical_margin_pct: number;
  demand_drivers: string;
  key_equipment: EquipmentCostItem[];
  marketing_channels: string[];
}

export interface OpportunityQueryResult {
  state: string;
  district: string;
  available_capital_inr: number;
  is_synthetic_benchmark: boolean;
  benchmark_notice: string;
  opportunities: RankedOpportunity[];
}

interface BackendPlanResponse {
  id: string;
  title: string;
  business_category: string;
  location: string;
  initial_investment: number;
  estimated_monthly_revenue: number;
  estimated_monthly_expenses: number;
  estimated_monthly_profit: number;
  payback_months: number | null;
  equipment_items: EquipmentCostItem[];
  expense_breakdown: ExpenseBreakdownRow[];
  marketing_strategy: { channels?: string[] };
  advisory_summary: {
    overview: string;
    performance: string;
    opportunities: string[];
    financial_recommendations: string[];
    market_demand: string;
    improvements: string[];
    action_plan: { timeline: string; action: string }[];
  };
  is_synthetic_benchmark: boolean;
  created_at: string;
}

function mapBackendPlan(plan: BackendPlanResponse): AdvisorReport {
  return {
    id: plan.id,
    title: plan.title,
    generatedAt: plan.created_at,
    sourceMode: "api",
    isSyntheticBenchmark: plan.is_synthetic_benchmark,
    disclaimer:
      "Persisted business plan generated using Phase 3 benchmark intelligence (synthetic baseline).",
    initialInvestment: plan.initial_investment,
    estimatedMonthlyRevenue: plan.estimated_monthly_revenue,
    estimatedMonthlyExpenses: plan.estimated_monthly_expenses,
    estimatedMonthlyProfit: plan.estimated_monthly_profit,
    paybackMonths: plan.payback_months,
    equipmentItems: plan.equipment_items,
    expenseBreakdown: plan.expense_breakdown,
    marketingChannels: plan.marketing_strategy?.channels ?? [],
    sections: {
      overview: plan.advisory_summary.overview,
      performance: plan.advisory_summary.performance,
      opportunities: plan.advisory_summary.opportunities,
      financialRecommendations: plan.advisory_summary.financial_recommendations,
      marketDemand: plan.advisory_summary.market_demand,
      improvements: plan.advisory_summary.improvements,
      actionPlan: plan.advisory_summary.action_plan,
    },
  };
}

export async function generateBusinessAdvisoryReport(
  input: AdvisorInput,
  accessToken?: string | null,
): Promise<AdvisorReport> {
  if (!accessToken) {
    throw new ApiError("Authentication required to generate a business plan.", 401);
  }
  const planTitle = input.title?.trim() || `${input.businessCategory} Growth Plan`;

  const response = await fetch(`${API_BASE}/advisory/business-plans`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      title: planTitle,
      business_category: input.businessCategory,
      location: input.businessLocation,
      state: input.state ?? "",
      district: input.district ?? "",
      initial_investment: input.initialInvestment,
      monthly_revenue: input.monthlyRevenue,
      monthly_expenses: input.monthlyExpenses,
      challenges: input.challenges,
      goals: input.goals,
    }),
  });
  if (!response.ok) {
    throw new ApiError("Unable to generate business plan", response.status);
  }
  const data = (await response.json()) as BackendPlanResponse;
  return mapBackendPlan(data);
}

export async function listSavedBusinessPlans(accessToken: string): Promise<AdvisorReport[]> {
  const response = await fetch(`${API_BASE}/advisory/business-plans`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return [];
  const data = (await response.json()) as BackendPlanResponse[];
  return data.map(mapBackendPlan);
}

export async function queryHyperlocalOpportunities(
  payload: {
    state: string;
    district: string;
    available_capital_inr: number;
    preferred_sector: string;
    local_resources: string[];
  },
  accessToken?: string | null,
): Promise<OpportunityQueryResult> {
  if (!accessToken) {
    throw new ApiError("Authentication required to query hyperlocal opportunities.", 401);
  }
  const response = await fetch(`${API_BASE}/advisory/opportunities`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError("Unable to score hyperlocal opportunities", response.status);
  }
  return (await response.json()) as OpportunityQueryResult;
}
