import * as React from "react";
import { Download, IndianRupee, Percent, TrendingUp, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ExpenseChart } from "@/components/charts/ExpenseChart";
import { ProfitChart } from "@/components/charts/ProfitChart";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { KpiCard } from "@/components/common/KpiCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { DEMO_EXPENSE_BREAKDOWN, DEMO_MONTHLY_LEDGER } from "@/data/mockData";
import { useChartTheme } from "@/hooks/useChartTheme";
import {
  calculateFinancialProjections,
  exportLedgerCsv,
} from "@/services/financialService";
import { formatINR } from "@/utils/formatters";

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink focus:border-[#16A36A] focus:outline-none";

export function FinancialInsights() {
  const { user } = useAppState();
  const ct = useChartTheme();
  const [dateRange, setDateRange] = React.useState<"6M" | "3M">("6M");

  const [calcInput, setCalcInput] = React.useState({
    investmentAmount: String(user.initialInvestment),
    monthlyRevenue: String(user.monthlyRevenue),
    monthlyExpenses: String(user.monthlyExpenses),
    expectedGrowthRatePct: "4",
  });

  const visibleLedger = React.useMemo(
    () => (dateRange === "3M" ? DEMO_MONTHLY_LEDGER.slice(-3) : DEMO_MONTHLY_LEDGER),
    [dateRange],
  );

  const projection = React.useMemo(
    () =>
      calculateFinancialProjections({
        investmentAmount: Number(calcInput.investmentAmount) || 0,
        monthlyRevenue: Number(calcInput.monthlyRevenue) || 0,
        monthlyExpenses: Number(calcInput.monthlyExpenses) || 0,
        expectedGrowthRatePct: Number(calcInput.expectedGrowthRatePct) || 0,
      }),
    [calcInput],
  );

  const totalRev = visibleLedger.reduce((acc, r) => acc + r.revenue, 0);
  const totalExp = visibleLedger.reduce((acc, r) => acc + r.expenses, 0);
  const netProfit = totalRev - totalExp;
  const marginPct = totalRev > 0 ? ((netProfit / totalRev) * 100).toFixed(1) : "0.0";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Financial Insights" },
          ]}
          title="Financial Insights & Projections"
          description="Revenue & expenditure analytics, cash-flow overview, and interactive INR break-even projections."
          badge={<StatusBadge tone="info">Demo Ledger + Estimates</StatusBadge>}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-line bg-surface p-1">
                {(["3M", "6M"] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setDateRange(range)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      dateRange === range
                        ? "bg-[#10243A] text-white dark:bg-[#16A36A]"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Last {range}
                  </button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportLedgerCsv(visibleLedger, user.businessName)}
              >
                <Download className="h-3.5 w-3.5" /> Export CSV Report
              </Button>
            </div>
          }
        />

        {/* Summary KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label={`Total Revenue (${dateRange})`}
            value={totalRev}
            formatter={(v) => formatINR(v)}
            accent="emerald"
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <KpiCard
            label={`Total Expenses (${dateRange})`}
            value={totalExp}
            formatter={(v) => formatINR(v)}
            accent="indigo"
            icon={<Wallet className="h-5 w-5" />}
          />
          <KpiCard
            label={`Net Profit (${dateRange})`}
            value={netProfit}
            formatter={(v) => formatINR(v)}
            accent="sky"
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <KpiCard
            label="Profit Margin"
            displayValue={`${marginPct}%`}
            accent="amber"
            icon={<Percent className="h-5 w-5" />}
            subtitle={<span>Monthly Growth: +5.3% avg</span>}
          />
        </div>

        {/* Interactive Financial Calculator */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Interactive Financial Calculator (Estimates Only)</CardTitle>
                <CardDescription>
                  Update values below to compute monthly surplus, annual estimates, and break-even
                  horizon.
                </CardDescription>
              </div>
              <StatusBadge tone="violet">Illustrative Projection</StatusBadge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
              <div className="space-y-1">
                <label htmlFor="calc-invest" className="text-xs font-medium text-ink">
                  Investment Amount (₹)
                </label>
                <input
                  id="calc-invest"
                  type="number"
                  min={0}
                  value={calcInput.investmentAmount}
                  onChange={(e) =>
                    setCalcInput({ ...calcInput, investmentAmount: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="calc-rev" className="text-xs font-medium text-ink">
                  Monthly Revenue (₹)
                </label>
                <input
                  id="calc-rev"
                  type="number"
                  min={0}
                  value={calcInput.monthlyRevenue}
                  onChange={(e) => setCalcInput({ ...calcInput, monthlyRevenue: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="calc-exp" className="text-xs font-medium text-ink">
                  Monthly Expenses (₹)
                </label>
                <input
                  id="calc-exp"
                  type="number"
                  min={0}
                  value={calcInput.monthlyExpenses}
                  onChange={(e) =>
                    setCalcInput({ ...calcInput, monthlyExpenses: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="calc-growth" className="text-xs font-medium text-ink">
                  Expected Monthly Growth (%)
                </label>
                <input
                  id="calc-growth"
                  type="number"
                  step="0.5"
                  value={calcInput.expectedGrowthRatePct}
                  onChange={(e) =>
                    setCalcInput({ ...calcInput, expectedGrowthRatePct: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-line bg-surface-subtle p-3.5">
                  <p className="text-xs text-ink-muted">Monthly Profit</p>
                  <p
                    className={`mt-1 font-mono text-lg font-bold ${
                      projection.monthlyProfit >= 0
                        ? "text-[#16A36A] dark:text-[#35C982]"
                        : "text-[#EF4444]"
                    }`}
                  >
                    {formatINR(projection.monthlyProfit)}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-surface-subtle p-3.5">
                  <p className="text-xs text-ink-muted">Annual Revenue Estimate</p>
                  <p className="mt-1 font-mono text-lg font-bold text-ink">
                    {formatINR(projection.annualRevenueEstimate)}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-surface-subtle p-3.5">
                  <p className="text-xs text-ink-muted">Annual Profit Estimate</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#16A36A] dark:text-[#35C982]">
                    {formatINR(projection.annualProfitEstimate)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-sm border-y border-line py-2.5">
                <span>
                  Profit Margin:{" "}
                  <strong className="font-mono text-ink">
                    {projection.profitMarginPct.toFixed(1)}%
                  </strong>
                </span>
                <span>
                  Break-Even Estimate:{" "}
                  <strong className="font-mono text-ink">
                    {projection.breakEvenMonths ? `${projection.breakEvenMonths} months` : "N/A"}
                  </strong>
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-ink">Financial Recommendations</p>
                <ul className="list-disc space-y-1 pl-5 text-xs text-ink-muted">
                  {projection.recommendations.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 4 Financial Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Revenue vs Expenses</CardTitle>
              <CardDescription>Monthly INR comparison</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart data={visibleLedger} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Monthly Profit Trends</CardTitle>
              <CardDescription>Revenue vs net operating surplus</CardDescription>
            </CardHeader>
            <CardContent>
              <ExpenseChart data={visibleLedger} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Expense Breakdown</CardTitle>
              <CardDescription>Operating cost categories (INR)</CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={DEMO_EXPENSE_BREAKDOWN}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: ct.axisColor }}
                    tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={145}
                    tick={{ fontSize: 11, fill: ct.axisColor }}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value))}
                    contentStyle={ct.tooltipStyle}
                  />
                  <Bar dataKey="amount" name="Expense (INR)" fill={ct.indigo} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cash Flow Overview</CardTitle>
              <CardDescription>Cumulative reserve trajectory</CardDescription>
            </CardHeader>
            <CardContent>
              <ProfitChart data={visibleLedger} />
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
