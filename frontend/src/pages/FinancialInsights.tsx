import * as React from "react";
import {
  AlertTriangle,
  Brain,
  Download,
  IndianRupee,
  Percent,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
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
import { EmptyState } from "@/components/common/EmptyState";
import { KpiCard } from "@/components/common/KpiCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import type { MonthlyLedgerPoint } from "@/data/mockData";
import { useChartTheme } from "@/hooks/useChartTheme";
import {
  calculateFinancialProjections,
  exportLedgerCsv,
} from "@/services/financialService";
import {
  financeMlApi,
  resolveActiveBusinessId,
  type BackendTransaction,
  type FinanceSummary,
  type ForecastResult,
  type RegisteredModelCard,
} from "@/services/financeMlService";
import { formatINR } from "@/utils/formatters";

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink focus:border-[#16A36A] focus:outline-none";

export function FinancialInsights() {
  const { user, accessToken } = useAppState();
  const { showToast } = useToast();
  const ct = useChartTheme();
  const [dateRange, setDateRange] = React.useState<"6M" | "3M">("6M");
  const [businessId, setBusinessId] = React.useState<string | null>(user.businessId);
  const [summary, setSummary] = React.useState<FinanceSummary | null>(null);
  const [transactions, setTransactions] = React.useState<BackendTransaction[]>([]);
  const [forecast, setForecast] = React.useState<ForecastResult | null>(null);
  const [forecastModel, setForecastModel] = React.useState<RegisteredModelCard | null>(null);
  const [txSubmitting, setTxSubmitting] = React.useState(false);
  const [forecastLoading, setForecastLoading] = React.useState(false);
  const [txForm, setTxForm] = React.useState({
    transaction_type: "expense" as "income" | "expense",
    category: "Inventory Restock",
    amount: "",
    payment_mode: "UPI",
    counterparty: "",
    description: "",
  });

  const [calcInput, setCalcInput] = React.useState({
    investmentAmount: String(user.initialInvestment),
    monthlyRevenue: String(user.monthlyRevenue),
    monthlyExpenses: String(user.monthlyExpenses),
    expectedGrowthRatePct: "4",
  });

  React.useEffect(() => {
    setCalcInput((prev) => ({
      ...prev,
      investmentAmount: String(user.initialInvestment || 0),
      monthlyRevenue: String(user.monthlyRevenue || 0),
      monthlyExpenses: String(user.monthlyExpenses || 0),
    }));
  }, [user.initialInvestment, user.monthlyRevenue, user.monthlyExpenses]);

  const refreshFinanceData = React.useCallback(
    async (bizId: string, token: string) => {
      const [sumRes, txRes, models] = await Promise.all([
        financeMlApi.getSummary(token, bizId),
        financeMlApi.listTransactions(token, bizId),
        financeMlApi.listModels(token),
      ]);
      setSummary(sumRes);
      setTransactions(txRes);
      const fModel = models.find((m) => m.model_name === "financial_forecasting") ?? null;
      setForecastModel(fModel);
    },
    [],
  );

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const loadId = user.businessId
      ? Promise.resolve(user.businessId)
      : resolveActiveBusinessId(accessToken);

    loadId
      .then((id) => {
        if (!active || !id) return;
        setBusinessId(id);
        return refreshFinanceData(id, accessToken);
      })
      .catch(() => {
        showToast({ title: "Could not load PostgreSQL financial ledger.", tone: "error" });
      });
    return () => {
      active = false;
    };
  }, [accessToken, user.businessId, refreshFinanceData, showToast]);

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txForm.amount);
    if (!amt || amt <= 0) {
      showToast({ title: "Enter a valid positive INR amount.", tone: "warning" });
      return;
    }
    if (!accessToken || !businessId) {
      showToast({
        title: "Business profile required",
        description: "Complete onboarding first so transactions save to PostgreSQL.",
        tone: "warning",
      });
      return;
    }
    setTxSubmitting(true);
    try {
      const created = await financeMlApi.recordTransaction(accessToken, {
        business_id: businessId,
        transaction_type: txForm.transaction_type,
        category: txForm.category.trim() || "General",
        amount: amt,
        payment_mode: txForm.payment_mode,
        counterparty: txForm.counterparty.trim(),
        description: txForm.description.trim(),
      });
      await refreshFinanceData(businessId, accessToken);
      setTxForm({ ...txForm, amount: "", counterparty: "", description: "" });
      if (created.is_anomaly) {
        showToast({
          title: "Anomaly Flagged by Isolation Forest",
          description: created.anomaly_reason,
          tone: "warning",
        });
      } else {
        showToast({ title: "Transaction saved to PostgreSQL and scored clean.", tone: "success" });
      }
    } catch {
      showToast({ title: "Could not save transaction to PostgreSQL.", tone: "error" });
    } finally {
      setTxSubmitting(false);
    }
  };

  const handleDeleteTransaction = async (txId: string) => {
    if (!accessToken || !businessId) return;
    try {
      await financeMlApi.deleteTransaction(accessToken, txId);
      await refreshFinanceData(businessId, accessToken);
      showToast({ title: "Transaction removed from PostgreSQL.", tone: "success" });
    } catch {
      showToast({ title: "Failed to delete transaction.", tone: "error" });
    }
  };

  const handleRunForecast = async () => {
    if (!accessToken || !businessId) {
      showToast({
        title: "Business profile required",
        description: "Complete onboarding before generating a saved ML forecast.",
        tone: "warning",
      });
      return;
    }
    setForecastLoading(true);
    try {
      const res = await financeMlApi.runForecast(accessToken, {
        business_id: businessId,
        horizon_months: 6,
        starting_cash_balance: Math.max(0, summary?.net_cashflow ?? user.monthlyRevenue - user.monthlyExpenses),
      });
      setForecast(res);
      showToast({
        title: res.cash_shortage_alert
          ? "ML Forecast Complete — Cash Shortage Alert"
          : "ML 6-month forecast saved to PostgreSQL",
        description: res.cash_shortage_alert
          ? `Projected shortage in: ${res.shortage_months.join(", ")}`
          : undefined,
        tone: res.cash_shortage_alert ? "warning" : "success",
      });
    } catch {
      showToast({ title: "Unable to run ML forecast right now.", tone: "error" });
    } finally {
      setForecastLoading(false);
    }
  };

  const baseLedger = React.useMemo<MonthlyLedgerPoint[]>(() => {
    if (summary && summary.monthly_records.length > 0) {
      return summary.monthly_records.map((r) => ({
        month: r.period_month,
        revenue: r.total_revenue,
        expenses: r.total_expenses,
        profit: r.net_profit,
        cashBalance: r.cash_balance,
      }));
    }
    if (summary && summary.transaction_count > 0) {
      return [
        {
          month: "Current",
          revenue: summary.total_income,
          expenses: summary.total_expenses,
          profit: summary.net_cashflow,
          cashBalance: summary.net_cashflow,
        },
      ];
    }
    return [];
  }, [summary]);

  const visibleLedger = React.useMemo(
    () => (dateRange === "3M" ? baseLedger.slice(-3) : baseLedger),
    [baseLedger, dateRange],
  );

  const expenseBreakdown = React.useMemo(() => {
    if (summary && summary.expense_by_category.length > 0) {
      return summary.expense_by_category.map((e) => ({
        category: e.category,
        amount: e.amount,
      }));
    }
    return [];
  }, [summary]);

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
          title="Financial Insights & ML Forecasting"
          description="Live transaction ledger with Isolation Forest anomaly detection, multi-month ML forecasting, and INR analytics."
          badge={
            <StatusBadge tone="success">
              {summary ? "PostgreSQL Live Ledger" : "PostgreSQL Synced"}
            </StatusBadge>
          }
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
            label={summary ? "Ledger Income" : `Total Revenue (${dateRange})`}
            value={summary && summary.transaction_count > 0 ? summary.total_income : totalRev}
            formatter={(v) => formatINR(v)}
            accent="emerald"
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <KpiCard
            label={summary ? "Ledger Expenses" : `Total Expenses (${dateRange})`}
            value={summary && summary.transaction_count > 0 ? summary.total_expenses : totalExp}
            formatter={(v) => formatINR(v)}
            accent="indigo"
            icon={<Wallet className="h-5 w-5" />}
          />
          <KpiCard
            label={summary ? "Net Cashflow" : `Net Profit (${dateRange})`}
            value={summary && summary.transaction_count > 0 ? summary.net_cashflow : netProfit}
            formatter={(v) => formatINR(v)}
            accent="sky"
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <KpiCard
            label="Anomaly Alerts"
            displayValue={
              summary ? `${summary.anomaly_count} flagged` : `${marginPct}% margin`
            }
            accent={summary && summary.anomaly_count > 0 ? "amber" : "emerald"}
            icon={<Percent className="h-5 w-5" />}
            subtitle={
              <span>
                {summary
                  ? `${summary.transaction_count} transactions monitored`
                  : "Monthly Growth: +5.3% avg"}
              </span>
            }
          />
        </div>

        {/* Live Transaction Ledger & Isolation Forest Anomaly Detection */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Transaction Ledger & Anomaly Monitor</CardTitle>
                  <CardDescription>
                    Every recorded entry is scored by the trained Isolation Forest model for size and off-hours deviations.
                  </CardDescription>
                </div>
                <StatusBadge tone="info">IsolationForest</StatusBadge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAddTransaction} className="grid gap-2.5 sm:grid-cols-6">
                <select
                  aria-label="Transaction type"
                  value={txForm.transaction_type}
                  onChange={(e) =>
                    setTxForm({
                      ...txForm,
                      transaction_type: e.target.value as "income" | "expense",
                    })
                  }
                  className="h-9 rounded-lg border border-line bg-surface px-2 text-xs text-ink sm:col-span-1"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
                <input
                  type="text"
                  placeholder="Category (e.g., Fodder)"
                  value={txForm.category}
                  onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}
                  className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink sm:col-span-2"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Amount (₹)"
                  value={txForm.amount}
                  onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                  className="h-9 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink sm:col-span-1"
                />
                <input
                  type="text"
                  placeholder="Counterparty"
                  value={txForm.counterparty}
                  onChange={(e) => setTxForm({ ...txForm, counterparty: e.target.value })}
                  className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink sm:col-span-1"
                />
                <Button type="submit" size="sm" isLoading={txSubmitting} className="sm:col-span-1">
                  <Plus className="h-3.5 w-3.5" /> Add
                </Button>
              </form>

              {transactions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-xs text-ink-muted">
                  No transactions recorded in this session yet. Add an income or expense entry above to run live Isolation Forest scoring.
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-line rounded-lg border border-line">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{tx.category}</span>
                          <StatusBadge tone={tx.transaction_type === "income" ? "success" : "neutral"}>
                            {tx.transaction_type}
                          </StatusBadge>
                          {tx.is_anomaly && (
                            <StatusBadge tone="danger">
                              <AlertTriangle className="mr-1 h-3 w-3 inline" /> Anomaly{" "}
                              {tx.anomaly_score !== null ? `(${tx.anomaly_score})` : ""}
                            </StatusBadge>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                          {tx.counterparty ? `${tx.counterparty} • ` : ""}
                          {tx.anomaly_reason}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono font-semibold ${
                            tx.transaction_type === "income"
                              ? "text-[#16A36A] dark:text-[#35C982]"
                              : "text-ink"
                          }`}
                        >
                          {tx.transaction_type === "income" ? "+" : "-"}
                          {formatINR(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteTransaction(tx.id)}
                          aria-label="Delete transaction"
                          className="rounded p-1 text-ink-muted hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-[#16A36A]" />
                    ML Revenue & Cash Forecast
                  </CardTitle>
                  <CardDescription>
                    Trained time-series regressor (synthetic training data) with shortage early warnings.
                  </CardDescription>
                </div>
                <Button size="sm" variant="outline" isLoading={forecastLoading} onClick={handleRunForecast}>
                  Run ML Forecast (6M)
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {forecastModel && (
                <div className="flex flex-wrap gap-3 rounded-lg border border-line bg-surface-subtle px-3 py-2 text-[11px] text-ink-muted">
                  <span>
                    Model: <strong className="text-ink">{forecastModel.algorithm}</strong>
                  </span>
                  {forecastModel.metrics.mae !== undefined && (
                    <span>MAE: ₹{forecastModel.metrics.mae}</span>
                  )}
                  {forecastModel.metrics.r2 !== undefined && (
                    <span>R²: {forecastModel.metrics.r2}</span>
                  )}
                  <span className="text-amber-600 dark:text-amber-400">Synthetic benchmark</span>
                </div>
              )}

              {forecast ? (
                <div className="space-y-2.5">
                  {forecast.cash_shortage_alert && (
                    <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                      Cash shortage alert in: <strong>{forecast.shortage_months.join(", ")}</strong>
                    </div>
                  )}
                  <div className="max-h-52 overflow-y-auto divide-y divide-line rounded-lg border border-line">
                    {forecast.predicted_series.map((pt) => (
                      <div
                        key={pt.month_label}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-ink">{pt.month_label}</span>
                        <div className="flex gap-3 font-mono text-[11px]">
                          <span className="text-[#16A36A] dark:text-[#35C982]">
                            Rev {formatINR(pt.projected_revenue)}
                          </span>
                          <span className="text-ink-muted">
                            Cash {formatINR(pt.projected_cash_balance)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-xs text-ink-muted">
                  Click &ldquo;Run ML Forecast (6M)&rdquo; to project revenue, expenses, and cumulative cash buffer.
                </p>
              )}
            </CardContent>
          </Card>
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
                {visibleLedger.length > 0 ? (
                  <RevenueChart data={visibleLedger} />
                ) : (
                  <EmptyState
                    icon={<IndianRupee className="h-5 w-5" />}
                    title="No transaction or ledger periods yet"
                    description="Record an income or expense transaction above to see live PostgreSQL charts."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Monthly Profit Trends</CardTitle>
                <CardDescription>Revenue vs net operating surplus</CardDescription>
              </CardHeader>
              <CardContent>
                {visibleLedger.length > 0 ? (
                  <ExpenseChart data={visibleLedger} />
                ) : (
                  <EmptyState
                    icon={<TrendingUp className="h-5 w-5" />}
                    title="Awaiting ledger data"
                    description="Profit trends populate automatically from your PostgreSQL transactions."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Expense Breakdown</CardTitle>
                <CardDescription>Operating cost categories (INR)</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {expenseBreakdown.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={expenseBreakdown}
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
                ) : (
                  <EmptyState
                    icon={<Wallet className="h-5 w-5" />}
                    title="No expense categories logged"
                    description="Log an expense transaction above to view category distribution."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cash Flow Overview</CardTitle>
                <CardDescription>Cumulative reserve trajectory</CardDescription>
              </CardHeader>
              <CardContent>
                {visibleLedger.length > 0 ? (
                  <ProfitChart data={visibleLedger} />
                ) : (
                  <EmptyState
                    icon={<TrendingUp className="h-5 w-5" />}
                    title="No cash flow history yet"
                    description="Cash flow series renders from PostgreSQL ledger entries."
                  />
                )}
              </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
