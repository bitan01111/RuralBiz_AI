import { ApiError } from "@/lib/api";
import { formatINR } from "@/utils/formatters";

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
  sourceMode: "api" | "demo";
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
  const planTitle = input.title?.trim() || `${input.businessCategory} Growth Plan`;

  if (accessToken) {
    try {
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
      if (response.ok) {
        const data = (await response.json()) as BackendPlanResponse;
        return mapBackendPlan(data);
      }
      if (response.status < 500) {
        throw new ApiError("Unable to generate business plan", response.status);
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
      // Offline fallback below
    }
  }

  const monthlyProfit = input.monthlyRevenue - input.monthlyExpenses;
  const marginPct =
    input.monthlyRevenue > 0 ? ((monthlyProfit / input.monthlyRevenue) * 100).toFixed(1) : "0.0";
  const paybackMonths =
    monthlyProfit > 0 ? Math.max(1, Math.ceil(input.initialInvestment / monthlyProfit)) : null;

  return {
    title: planTitle,
    generatedAt: new Date().toISOString(),
    sourceMode: "demo",
    isSyntheticBenchmark: true,
    disclaimer:
      "Illustrative advisory report & equipment benchmark generated via deterministic frontend logic (backend offline).",
    initialInvestment: input.initialInvestment,
    estimatedMonthlyRevenue: input.monthlyRevenue,
    estimatedMonthlyExpenses: input.monthlyExpenses,
    estimatedMonthlyProfit: monthlyProfit,
    paybackMonths,
    equipmentItems: [
      { item: "Storage racks, bins & basic fixtures", estimated_cost_inr: 28000 },
      { item: "Digital weighing scale & UPI QR billing kit", estimated_cost_inr: 18000 },
      { item: "Moisture-proof inventory pallets", estimated_cost_inr: 16000 },
    ],
    expenseBreakdown: [
      { category: "Inventory & Raw Material Procurement", monthly_inr: Math.round(input.monthlyExpenses * 0.65) },
      { category: "Premises Rent & Utilities", monthly_inr: Math.round(input.monthlyExpenses * 0.13) },
      { category: "Transport & Packaging", monthly_inr: Math.round(input.monthlyExpenses * 0.12) },
      { category: "Staffing & Maintenance", monthly_inr: Math.round(input.monthlyExpenses * 0.1) },
    ],
    marketingChannels: [
      "Weekly haat-day staple & seasonal bundle promotions",
      "WhatsApp broadcast reminders for repeat local buyers",
      "Transparent digital UPI receipts for credit credibility",
    ],
    sections: {
      overview: `${input.businessCategory} enterprise operating in ${input.businessLocation} with initial capital of ${formatINR(input.initialInvestment)}. Primary stated goal: ${input.goals || "Sustainable revenue growth and formal credit readiness"}.`,
      performance:
        monthlyProfit >= 0
          ? `Estimated monthly net surplus is ${formatINR(monthlyProfit)} (${marginPct}% operating margin) based on ${formatINR(input.monthlyRevenue)} revenue against ${formatINR(input.monthlyExpenses)} expenses.${paybackMonths ? ` At current surplus, estimated capital payback is ~${paybackMonths} months.` : ""}`
          : `Current monthly expenses (${formatINR(input.monthlyExpenses)}) exceed monthly revenue (${formatINR(input.monthlyRevenue)}) by ${formatINR(Math.abs(monthlyProfit))}. Immediate working-capital cost control is recommended.`,
      opportunities: [
        `Bundle high-frequency staples or regional inputs suited to ${input.businessLocation} demand cycles.`,
        "Adopt digital UPI settlement tracking to establish verifiable cash-flow history for institutional loans.",
        "Evaluate Central/State micro-enterprise subsidy programs for equipment or packaging upgrades.",
      ],
      financialRecommendations: [
        `Maintain a dedicated working-capital reserve equal to at least 1.5x monthly expenses (${formatINR(Math.round(input.monthlyExpenses * 1.5))}).`,
        "Separate household withdrawals from business cash register entries on a weekly schedule.",
        "Negotiate consolidated wholesale purchasing on your top 20% fastest-moving items.",
      ],
      marketDemand: `In ${input.businessLocation}, rural micro-enterprises in ${input.businessCategory} typically see peak demand around harvest periods, local haat days, and festival quarters. Address stated challenge ("${input.challenges || "Seasonal cash fluctuations"}") by pre-stocking fast-turnover SKUs 3 weeks ahead of peak demand.`,
      improvements: [
        "Standardize supplier invoices and daily ledger reconciliation.",
        "Track top 10 SKUs by gross margin rather than revenue volume alone.",
        "Prepare masked KYC and Udyam registration records before approaching partner banks.",
      ],
      actionPlan: [
        { timeline: "Weeks 1–2", action: "Audit top 5 expense categories and eliminate slow-moving stock." },
        { timeline: "Weeks 3–4", action: "Upload Udyam & bank ledger documents for verification readiness." },
        { timeline: "Month 2", action: "Review eligible MUDRA / PMEGP schemes with local bank or advisor." },
        { timeline: "Month 3", action: "Re-evaluate monthly margin target against actual INR cash-flow records." },
      ],
    },
  };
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
  if (accessToken) {
    try {
      const response = await fetch(`${API_BASE}/advisory/opportunities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        return (await response.json()) as OpportunityQueryResult;
      }
    } catch {
      // Offline fallback below
    }
  }

  return {
    state: payload.state,
    district: payload.district,
    available_capital_inr: payload.available_capital_inr,
    is_synthetic_benchmark: true,
    benchmark_notice:
      "Illustrative hyperlocal opportunity benchmark (connect authenticated backend API for live server scoring).",
    opportunities: [
      {
        opportunity_id: "opp-kirana-agri",
        title: "Hybrid Rural Kirana & Agri-Input Depot",
        sector: "Rural Retail & Agri Inputs",
        fit_score: 88,
        min_capital_inr: 80000,
        recommended_capital_inr: 160000,
        capital_readiness_note: "Aligned with rural retail & seasonal seed demand",
        estimated_monthly_revenue_inr: 115200,
        estimated_monthly_profit_inr: 22500,
        typical_margin_pct: 19.5,
        demand_drivers: `${payload.district} (${payload.state}): High daily household repeat footfall paired with Kharif/Rabi input spikes.`,
        key_equipment: [
          { item: "Steel display racks & storage bins", estimated_cost_inr: 28000 },
          { item: "Electronic scale & UPI billing tablet", estimated_cost_inr: 26000 },
        ],
        marketing_channels: [
          "Weekly haat-day combo packs",
          "WhatsApp pre-booking for seeds and staples",
        ],
      },
      {
        opportunity_id: "opp-dairy-chilling",
        title: "Village Milk Collection & Chilling Micro-Center",
        sector: "Dairy & Livestock",
        fit_score: 82,
        min_capital_inr: 120000,
        recommended_capital_inr: 220000,
        capital_readiness_note: "Strong fit where village dairy households & road connectivity exist",
        estimated_monthly_revenue_inr: 158400,
        estimated_monthly_profit_inr: 34800,
        typical_margin_pct: 22.0,
        demand_drivers: `${payload.district} (${payload.state}): Steady morning/evening milk procurement demand.`,
        key_equipment: [
          { item: "Stainless-steel milk cans & fat analyzer", estimated_cost_inr: 70000 },
          { item: "Compact bulk milk cooler (300L)", estimated_cost_inr: 95000 },
        ],
        marketing_channels: [
          "Direct village dairy farmer procurement",
          "Block cooperative union supply linkage",
        ],
      },
    ],
  };
}
