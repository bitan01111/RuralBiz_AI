import { authApi } from "@/services/authService";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface BackendTransaction {
  id: string;
  business_id: string;
  transaction_type: "income" | "expense";
  category: string;
  amount: number;
  occurred_at: string;
  payment_mode: string;
  counterparty: string;
  description: string;
  is_anomaly: boolean;
  anomaly_score: number | null;
  anomaly_reason: string;
}

export interface FinanceSummary {
  business_id: string;
  total_income: number;
  total_expenses: number;
  net_cashflow: number;
  transaction_count: number;
  anomaly_count: number;
  expense_by_category: { category: string; amount: number }[];
  monthly_records: {
    id: string;
    period_month: string;
    total_revenue: number;
    total_expenses: number;
    net_profit: number;
    cash_balance: number;
  }[];
}

export interface ForecastSeriesPoint {
  month_label: string;
  projected_revenue: number;
  projected_expenses: number;
  projected_profit: number;
  projected_cash_balance: number;
}

export interface ForecastResult {
  id?: string;
  model_version: string;
  horizon_months: number;
  predicted_series: ForecastSeriesPoint[];
  cash_shortage_alert: boolean;
  shortage_months: string[];
  metrics: Record<string, number>;
  is_synthetic_model: boolean;
}

export interface RiskDriver {
  factor: string;
  importance: number;
  observation: string;
}

export interface RiskPredictionResult {
  id?: string;
  model_version: string;
  overall_score: number;
  risk_category: "Low" | "Moderate" | "High";
  financial_risk: number;
  operational_risk: number;
  market_risk: number;
  top_drivers: RiskDriver[];
  early_warnings: string[];
  mitigations: string[];
  is_synthetic_model: boolean;
}

export interface RegisteredModelCard {
  id: string;
  model_name: string;
  model_version: string;
  algorithm: string;
  task_type: string;
  metrics: Record<string, number>;
  is_synthetic_training_data: boolean;
}

async function apiJson<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function resolveActiveBusinessId(accessToken: string): Promise<string | null> {
  const businesses = await authApi.listBusinesses(accessToken);
  if (!businesses.length) return null;
  const primary = businesses.find((b) => b.is_primary) ?? businesses[0];
  return primary.id;
}

export const financeMlApi = {
  getSummary: (accessToken: string, businessId: string) =>
    apiJson<FinanceSummary>(`/finance/summary?business_id=${businessId}`, accessToken),

  listTransactions: (accessToken: string, businessId: string) =>
    apiJson<BackendTransaction[]>(`/finance/transactions?business_id=${businessId}`, accessToken),

  recordTransaction: (
    accessToken: string,
    payload: {
      business_id: string;
      transaction_type: "income" | "expense";
      category: string;
      amount: number;
      payment_mode: string;
      counterparty: string;
      description: string;
      occurred_at?: string;
    },
  ) =>
    apiJson<BackendTransaction>("/finance/transactions", accessToken, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (accessToken: string, txId: string) =>
    apiJson<void>(`/finance/transactions/${txId}`, accessToken, { method: "DELETE" }),

  listModels: (accessToken: string) => apiJson<RegisteredModelCard[]>("/ml/models", accessToken),

  runForecast: (
    accessToken: string,
    payload: {
      business_id: string;
      horizon_months: number;
      starting_cash_balance: number;
      historical_revenues?: number[];
      historical_expenses?: number[];
    },
  ) =>
    apiJson<ForecastResult>("/ml/forecast", accessToken, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  runRiskAssessment: (
    accessToken: string,
    payload: {
      business_id: string;
      monthly_revenue: number;
      monthly_expenses: number;
      existing_loans: number;
      outstanding_payments: number;
      stability: "High" | "Moderate" | "Low";
      market_demand: "Strong" | "Steady" | "Weak";
      customer_dependency: "Low" | "Balanced" | "Concentrated";
    },
  ) =>
    apiJson<RiskPredictionResult>("/ml/risk", accessToken, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
