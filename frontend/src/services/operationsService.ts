const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface DigitalTwinMonthPoint {
  month_label: string;
  baseline_profit: number;
  simulated_revenue: number;
  simulated_expenses: number;
  simulated_profit: number;
  cumulative_cash: number;
}

export interface PlannedVsActualComparison {
  planned_monthly_revenue: number;
  actual_monthly_revenue: number;
  revenue_variance_pct: number;
  planned_monthly_profit: number;
  actual_monthly_profit: number;
  profit_variance_pct: number;
  status_label: string;
}

export interface DigitalTwinResult {
  id: string;
  business_id: string;
  scenario_name: string;
  baseline_monthly_revenue: number;
  baseline_monthly_expenses: number;
  baseline_monthly_profit: number;
  simulated_monthly_revenue: number;
  simulated_monthly_expenses: number;
  simulated_monthly_profit: number;
  monthly_profit_delta: number;
  break_even_months: number | null;
  projected_series: DigitalTwinMonthPoint[];
  planned_vs_actual: PlannedVsActualComparison;
  growth_recommendations: string[];
  is_synthetic_simulation: boolean;
}

export interface NotificationItem {
  id: string;
  category: string;
  severity: string;
  title: string;
  message: string;
  action_url: string;
  is_read: boolean;
  created_at: string;
}

export interface RoleDashboardOverview {
  role: string;
  headline: string;
  metrics: Record<string, number>;
  recent_alerts: NotificationItem[];
  portfolio_items: {
    id: string;
    name: string;
    category: string;
    location: string;
    monthly_revenue: number;
    monthly_expenses: number;
  }[];
}

async function opsJson<T>(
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
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export const operationsApi = {
  simulateDigitalTwin: (
    accessToken: string,
    payload: {
      business_id: string;
      scenario_name: string;
      extra_investment_inr: number;
      price_change_pct: number;
      expense_change_pct: number;
      demand_change_pct: number;
      subsidy_grant_inr: number;
      horizon_months: number;
    },
  ) =>
    opsJson<DigitalTwinResult>("/operations/digital-twin/simulate", accessToken, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getDashboardOverview: (accessToken: string) =>
    opsJson<RoleDashboardOverview>("/operations/dashboard", accessToken),

  listNotifications: (accessToken: string) =>
    opsJson<NotificationItem[]>("/operations/notifications", accessToken),

  markNotificationRead: (accessToken: string, notifId: string) =>
    opsJson<NotificationItem>(`/operations/notifications/${notifId}/read`, accessToken, {
      method: "PATCH",
    }),

  downloadReport: async (accessToken: string, businessId: string, format: "pdf" | "csv") => {
    const res = await fetch(`${API_BASE}/operations/reports/business/${businessId}/${format}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ruralbiz_report_${businessId}.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  },
};
