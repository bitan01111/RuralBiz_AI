import * as React from "react";
import { Download, Layers, Play, Sliders, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { KpiCard } from "@/components/common/KpiCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { useChartTheme } from "@/hooks/useChartTheme";
import { resolveActiveBusinessId } from "@/services/financeMlService";
import {
  operationsApi,
  type DigitalTwinResult,
} from "@/services/operationsService";
import { formatINR } from "@/utils/formatters";

export function DigitalTwin() {
  const { user, accessToken } = useAppState();
  const { showToast } = useToast();
  const ct = useChartTheme();
  const [businessId, setBusinessId] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  const [params, setParams] = React.useState({
    scenario_name: "Festival Demand & Bulk Purchase Scenario",
    extra_investment_inr: 50000,
    subsidy_grant_inr: 15000,
    price_change_pct: 5,
    expense_change_pct: 2,
    demand_change_pct: 15,
    horizon_months: 6,
  });

  const [apiResult, setApiResult] = React.useState<DigitalTwinResult | null>(null);

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    if (user.businessId) {
      setBusinessId(user.businessId);
      return;
    }
    resolveActiveBusinessId(accessToken)
      .then((id) => {
        if (active && id) setBusinessId(id);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [accessToken, user.businessId]);

  const previewSimulation = React.useMemo<DigitalTwinResult>(() => {
    const baseRev = Math.max(1000, user.monthlyRevenue);
    const baseExp = Math.max(500, user.monthlyExpenses);
    const baseProfit = baseRev - baseExp;
    const simRev = Math.round(
      baseRev * (1 + params.price_change_pct / 100) * (1 + params.demand_change_pct / 100),
    );
    const simExp = Math.round(
      baseExp *
        (1 + params.expense_change_pct / 100) *
        (1 + Math.max(0, params.demand_change_pct / 100) * 0.45),
    );
    const simProfit = simRev - simExp;
    const delta = simProfit - baseProfit;
    const netInvest = Math.max(0, params.extra_investment_inr - params.subsidy_grant_inr);
    const breakEven =
      netInvest > 0 && simProfit > 0 ? Math.max(1, Math.ceil(netInvest / simProfit)) : 1;

    let cash = params.subsidy_grant_inr - params.extra_investment_inr;
    const projected_series = Array.from({ length: params.horizon_months }, (_, idx) => {
      const ramp = Math.min(1, 0.6 + 0.08 * (idx + 1));
      const mRev = Math.round(baseRev + (simRev - baseRev) * ramp);
      const mExp = Math.round(baseExp + (simExp - baseExp) * ramp);
      const mProf = mRev - mExp;
      cash += mProf;
      return {
        month_label: `Month +${idx + 1}`,
        baseline_profit: baseProfit,
        simulated_revenue: mRev,
        simulated_expenses: mExp,
        simulated_profit: mProf,
        cumulative_cash: cash,
      };
    });

    return {
      id: "preview-twin",
      business_id: user.businessId ?? "",
      scenario_name: params.scenario_name,
      baseline_monthly_revenue: baseRev,
      baseline_monthly_expenses: baseExp,
      baseline_monthly_profit: baseProfit,
      simulated_monthly_revenue: simRev,
      simulated_monthly_expenses: simExp,
      simulated_monthly_profit: simProfit,
      monthly_profit_delta: delta,
      break_even_months: breakEven,
      projected_series,
      planned_vs_actual: {
        planned_monthly_revenue: baseRev,
        actual_monthly_revenue: baseRev,
        revenue_variance_pct: 0,
        planned_monthly_profit: baseProfit,
        actual_monthly_profit: baseProfit,
        profit_variance_pct: 0,
        status_label: "Baseline Profile Preview",
      },
      growth_recommendations: [
        delta >= 0
          ? `Scenario adds ${formatINR(delta)} monthly surplus compared to your current baseline.`
          : `Scenario lowers profit by ${formatINR(Math.abs(delta))} — tighten cost assumptions.`,
        "Validate subsidy eligibility on Government Schemes before committing additional capex.",
        "Digital Twin simulations are synthetic planning models — reconcile monthly with real ledger actuals.",
      ],
      is_synthetic_simulation: true,
    };
  }, [user, params]);

  const result = apiResult ?? previewSimulation;

  const handleRunSimulation = async () => {
    if (!accessToken || !businessId) {
      showToast({
        title: "Business profile required",
        description: "Complete onboarding first to save Digital Twin runs to PostgreSQL.",
        tone: "warning",
      });
      return;
    }
    setRunning(true);
    try {
      const res = await operationsApi.simulateDigitalTwin(accessToken, {
        business_id: businessId,
        ...params,
      });
      setApiResult(res);
      showToast({ title: "Digital Twin scenario saved to PostgreSQL.", tone: "success" });
    } catch {
      showToast({ title: "Unable to run backend Digital Twin.", tone: "error" });
    } finally {
      setRunning(false);
    }
  };

  const handleDownloadReport = async (format: "pdf" | "csv") => {
    if (!accessToken || !businessId) {
      showToast({
        title: `Complete onboarding to export ${format.toUpperCase()} business reports.`,
        tone: "warning",
      });
      return;
    }
    try {
      await operationsApi.downloadReport(accessToken, businessId, format);
      showToast({ title: `${format.toUpperCase()} report downloaded from PostgreSQL.`, tone: "success" });
    } catch {
      showToast({ title: `Unable to export ${format.toUpperCase()} report.`, tone: "error" });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Digital Twin & What-If Simulator" },
          ]}
          title="Business Digital Twin & What-If Simulator"
          description="Stress-test capital investment, pricing, expenses, demand shifts, and government subsidies against planned-vs-actual growth."
          badge={
            apiResult ? (
              <StatusBadge tone="success">Saved DB Twin Scenario</StatusBadge>
            ) : (
              <StatusBadge tone="violet">Interactive Simulation Model</StatusBadge>
            )
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void handleDownloadReport("csv")}>
                <Download className="h-3.5 w-3.5" /> CSV Report
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleDownloadReport("pdf")}>
                <Download className="h-3.5 w-3.5" /> PDF Executive Report
              </Button>
              <Button size="sm" isLoading={running} onClick={handleRunSimulation}>
                <Play className="h-3.5 w-3.5" /> Run &amp; Save Simulation
              </Button>
            </div>
          }
        />

        {/* KPI Comparison */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Baseline Monthly Profit"
            value={result.baseline_monthly_profit}
            formatter={(v) => formatINR(v)}
            accent="sky"
            icon={<Layers className="h-5 w-5" />}
          />
          <KpiCard
            label="Simulated Monthly Profit"
            value={result.simulated_monthly_profit}
            formatter={(v) => formatINR(v)}
            accent="emerald"
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <KpiCard
            label="Monthly Profit Delta"
            displayValue={`${result.monthly_profit_delta >= 0 ? "+" : ""}${formatINR(result.monthly_profit_delta)}`}
            accent={result.monthly_profit_delta >= 0 ? "emerald" : "amber"}
            icon={<Sliders className="h-5 w-5" />}
          />
          <KpiCard
            label="Incremental Payback"
            displayValue={result.break_even_months ? `${result.break_even_months} mo` : "N/A"}
            accent="indigo"
            icon={<TrendingUp className="h-5 w-5" />}
            subtitle={<span>{result.planned_vs_actual.status_label}</span>}
          />
        </div>

        {/* Controls + Trajectory Chart */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>What-If Scenario Parameters</CardTitle>
              <CardDescription>Adjust operational &amp; funding variables in real time</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="space-y-1">
                <label htmlFor="twin-name" className="font-medium text-ink">
                  Scenario Name
                </label>
                <input
                  id="twin-name"
                  type="text"
                  value={params.scenario_name}
                  onChange={(e) => setParams({ ...params, scenario_name: e.target.value })}
                  className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="twin-invest" className="font-medium text-ink">
                    Extra Investment (₹)
                  </label>
                  <input
                    id="twin-invest"
                    type="number"
                    min={0}
                    value={params.extra_investment_inr}
                    onChange={(e) =>
                      setParams({ ...params, extra_investment_inr: Number(e.target.value) || 0 })
                    }
                    className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="twin-subsidy" className="font-medium text-ink">
                    Subsidy / Grant (₹)
                  </label>
                  <input
                    id="twin-subsidy"
                    type="number"
                    min={0}
                    value={params.subsidy_grant_inr}
                    onChange={(e) =>
                      setParams({ ...params, subsidy_grant_inr: Number(e.target.value) || 0 })
                    }
                    className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
                  />
                </div>
              </div>

              {[
                { key: "demand_change_pct", label: "Demand Volume Shift (%)", min: -40, max: 100 },
                { key: "price_change_pct", label: "Selling Price Change (%)", min: -30, max: 60 },
                { key: "expense_change_pct", label: "Operating Expense Change (%)", min: -30, max: 60 },
              ].map((slider) => (
                <div key={slider.key} className="space-y-1">
                  <div className="flex justify-between font-medium text-ink">
                    <span>{slider.label}</span>
                    <span className="font-mono">
                      {Number(params[slider.key as keyof typeof params]) >= 0 ? "+" : ""}
                      {params[slider.key as keyof typeof params]}%
                    </span>
                  </div>
                  <input
                    aria-label={slider.label}
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    value={Number(params[slider.key as keyof typeof params])}
                    onChange={(e) =>
                      setParams({ ...params, [slider.key]: Number(e.target.value) })
                    }
                    className="w-full accent-[#16A36A]"
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Simulated Profit &amp; Cumulative Cash Trajectory</CardTitle>
              <CardDescription>
                Comparing baseline monthly surplus against What-If trajectory over {params.horizon_months} months
              </CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={result.projected_series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
                  <XAxis dataKey="month_label" tick={{ fontSize: 11, fill: ct.axisColor }} axisLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: ct.axisColor }}
                    tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    axisLine={false}
                  />
                  <Tooltip formatter={(val) => formatINR(Number(val))} contentStyle={ct.tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="simulated_profit"
                    name="Simulated Profit"
                    stroke={ct.emerald}
                    fill={ct.emerald}
                    fillOpacity={0.2}
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="baseline_profit"
                    name="Baseline Profit"
                    stroke={ct.indigo}
                    fill={ct.indigo}
                    fillOpacity={0.08}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Planned vs Actual + Growth Recommendations */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Planned vs Actual Tracking</CardTitle>
              <CardDescription>{result.planned_vs_actual.status_label}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex justify-between rounded-lg bg-surface-subtle px-3 py-2.5">
                <span className="text-ink-muted">Planned Revenue</span>
                <span className="font-mono font-semibold text-ink">
                  {formatINR(result.planned_vs_actual.planned_monthly_revenue)}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-surface-subtle px-3 py-2.5">
                <span className="text-ink-muted">Actual Revenue</span>
                <span className="font-mono font-semibold text-ink">
                  {formatINR(result.planned_vs_actual.actual_monthly_revenue)} (
                  {result.planned_vs_actual.revenue_variance_pct >= 0 ? "+" : ""}
                  {result.planned_vs_actual.revenue_variance_pct}%)
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-surface-subtle px-3 py-2.5">
                <span className="text-ink-muted">Actual vs Planned Profit Variance</span>
                <span className="font-mono font-semibold text-[#16A36A] dark:text-[#35C982]">
                  {result.planned_vs_actual.profit_variance_pct >= 0 ? "+" : ""}
                  {result.planned_vs_actual.profit_variance_pct}%
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Growth &amp; Scenario Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs">
                {result.growth_recommendations.map((tip) => (
                  <li
                    key={tip}
                    className="rounded-lg border border-line bg-surface-subtle/70 px-3.5 py-2.5 text-ink"
                  >
                    {tip}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
