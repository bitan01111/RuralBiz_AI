import * as React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  Compass,
  FileCheck2,
  IndianRupee,
  MessageSquare,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { ExpenseChart } from "@/components/charts/ExpenseChart";
import { ProfitChart, RevenueDistributionPie } from "@/components/charts/ProfitChart";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { EmptyState } from "@/components/common/EmptyState";
import { KpiCard } from "@/components/common/KpiCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaggerGrid, StaggerItem } from "@/components/motion/MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";
import type { GovernmentScheme, MonthlyLedgerPoint } from "@/data/mockData";
import { financeMlApi, type FinanceSummary } from "@/services/financeMlService";
import { operationsApi, type RoleDashboardOverview } from "@/services/operationsService";
import { fetchBackendSchemes } from "@/services/schemeService";
import { formatINR } from "@/utils/formatters";

export function Dashboard() {
  const { user, activeRole, documents, accessToken } = useAppState();
  const [roleOverview, setRoleOverview] = React.useState<RoleDashboardOverview | null>(null);
  const [summary, setSummary] = React.useState<FinanceSummary | null>(null);
  const [schemes, setSchemes] = React.useState<GovernmentScheme[]>([]);
  const [loadingData, setLoadingData] = React.useState(false);

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setLoadingData(true);

    const tasks: Promise<void>[] = [
      operationsApi
        .getDashboardOverview(accessToken)
        .then((res) => {
          if (active) setRoleOverview(res);
        })
        .catch(() => undefined),
      fetchBackendSchemes({ query: "", level: "All", category: "All" })
        .then((rows) => {
          if (active && rows) setSchemes(rows);
        })
        .catch(() => undefined),
    ];

    if (user.businessId) {
      tasks.push(
        financeMlApi
          .getSummary(accessToken, user.businessId)
          .then((res) => {
            if (active) setSummary(res);
          })
          .catch(() => undefined),
      );
    }

    Promise.all(tasks).finally(() => {
      if (active) setLoadingData(false);
    });

    return () => {
      active = false;
    };
  }, [accessToken, user.businessId]);

  const effectiveRevenue =
    summary && summary.transaction_count > 0 ? summary.total_income : user.monthlyRevenue;
  const effectiveExpenses =
    summary && summary.transaction_count > 0 ? summary.total_expenses : user.monthlyExpenses;
  const estimatedProfit = effectiveRevenue - effectiveExpenses;
  const marginPct =
    effectiveRevenue > 0 ? ((estimatedProfit / effectiveRevenue) * 100).toFixed(1) : "0.0";
  const expenseRatioPct =
    effectiveRevenue > 0 ? ((effectiveExpenses / effectiveRevenue) * 100).toFixed(1) : "0.0";

  const ledgerSeries: MonthlyLedgerPoint[] = React.useMemo(() => {
    if (summary && summary.monthly_records.length > 0) {
      return summary.monthly_records.map((r) => ({
        month: r.period_month,
        revenue: r.total_revenue,
        expenses: r.total_expenses,
        profit: r.net_profit,
        cashBalance: r.cash_balance,
      }));
    }
    if (effectiveRevenue > 0 || effectiveExpenses > 0) {
      return [
        {
          month: "Current",
          revenue: effectiveRevenue,
          expenses: effectiveExpenses,
          profit: estimatedProfit,
          cashBalance: estimatedProfit,
        },
      ];
    }
    return [];
  }, [summary, effectiveRevenue, effectiveExpenses, estimatedProfit]);

  const categorySlices = React.useMemo(() => {
    const palette = ["#16A36A", "#38BDF8", "#6366F1", "#F5B942", "#8B5CF6"];
    if (summary && summary.expense_by_category.length > 0) {
      return summary.expense_by_category.map((c, idx) => ({
        name: c.category,
        value: c.amount,
        color: palette[idx % palette.length],
      }));
    }
    return [];
  }, [summary]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Dashboard" }]}
          title="Welcome back! Let's grow your business with RuralBiz AI."
          description={
            user.businessName
              ? `${user.businessName} • ${user.businessCategory} • ${user.businessLocation}`
              : "Complete your business onboarding to populate live enterprise metrics."
          }
          badge={
            <StatusBadge tone="success">
              {loadingData
                ? "Syncing PostgreSQL..."
                : roleOverview?.headline ?? "PostgreSQL Live Workspace"}
            </StatusBadge>
          }
          actions={
            <StatusBadge tone="indigo">Verified Role: {activeRole}</StatusBadge>
          }
        />

        {!user.businessId && (
          <Card className="border-[#16A36A]/35 bg-[#16A36A]/8">
            <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-ink">No Business Profile Saved Yet</p>
                <p className="text-xs text-ink-muted">
                  Complete onboarding so transactions, ML risk scoring, and Digital Twin simulations link to PostgreSQL.
                </p>
              </div>
              <Link to="/onboarding">
                <Button variant="primary" size="sm">Complete Onboarding</Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Role-Specific Context Strip for Advisor & Admin */}
        {activeRole !== "Entrepreneur" && (
          <Card className="border-[#38BDF8]/35 bg-[#38BDF8]/8">
            <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {activeRole === "Advisor"
                      ? `Advisor Portfolio View (${Array.isArray(roleOverview?.portfolio_items) ? roleOverview.portfolio_items.length : 0} Active PostgreSQL Enterprises)`
                      : `Platform Admin Overview (${documents.length} Document Records)`}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {roleOverview?.headline ?? "Live data aggregated from PostgreSQL operations overview."}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link to="/documents">
                  <Button variant="outline" size="sm">
                    Review Verifications ({documents.filter((d) => d.status === "Pending").length})
                  </Button>
                </Link>
                <Link to="/system">
                  <Button variant="navy" size="sm">
                    System Telemetry
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 4 Live KPI Cards */}
        <StaggerGrid className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StaggerItem>
            <KpiCard
              label={summary && summary.transaction_count > 0 ? "Ledger Income" : "Monthly Revenue Baseline"}
              value={effectiveRevenue}
              formatter={(v) => formatINR(v)}
              accent="emerald"
              icon={<IndianRupee className="h-5 w-5" />}
              subtitle={
                <span className="inline-flex items-center gap-1 font-medium text-[#16A36A] dark:text-[#35C982]">
                  <TrendingUp className="h-3.5 w-3.5" />{" "}
                  {summary ? `${summary.transaction_count} transactions recorded` : "From onboarding profile"}
                </span>
              }
              badge={<StatusBadge tone="success">INR</StatusBadge>}
            />
          </StaggerItem>

          <StaggerItem>
            <KpiCard
              label={summary && summary.transaction_count > 0 ? "Ledger Expenses" : "Monthly Expenses Baseline"}
              value={effectiveExpenses}
              formatter={(v) => formatINR(v)}
              accent="indigo"
              icon={<Wallet className="h-5 w-5" />}
              subtitle={
                <span className="inline-flex items-center gap-1 font-medium text-[#D97706] dark:text-[#FCD34D]">
                  <TrendingDown className="h-3.5 w-3.5" /> {expenseRatioPct}% of revenue
                </span>
              }
              badge={<StatusBadge tone="indigo">Operating</StatusBadge>}
            />
          </StaggerItem>

          <StaggerItem>
            <KpiCard
              label="Estimated Net Cashflow"
              value={estimatedProfit}
              formatter={(v) => formatINR(v)}
              accent={estimatedProfit >= 0 ? "sky" : "danger"}
              icon={<TrendingUp className="h-5 w-5" />}
              subtitle={<span>Operating margin: {marginPct}%</span>}
              badge={
                <StatusBadge tone={estimatedProfit >= 0 ? "success" : "danger"}>
                  {estimatedProfit >= 0 ? "Surplus" : "Deficit"}
                </StatusBadge>
              }
            />
          </StaggerItem>

          <StaggerItem>
            <KpiCard
              label="Monitored Risk & Anomalies"
              displayValue={`${summary?.anomaly_count ?? 0} Flagged`}
              accent={(summary?.anomaly_count ?? 0) > 0 ? "amber" : "emerald"}
              icon={<ShieldAlert className="h-5 w-5" />}
              subtitle={<span>{documents.length} documents tracked</span>}
              badge={
                <StatusBadge tone={(summary?.anomaly_count ?? 0) > 0 ? "warning" : "success"}>
                  {(summary?.anomaly_count ?? 0) > 0 ? "Review Alerts" : "Clean"}
                </StatusBadge>
              }
            />
          </StaggerItem>
        </StaggerGrid>

        {/* Quick Actions Bar */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Link to="/business-advisor">
              <Button variant="primary" size="sm">
                <Briefcase className="h-3.5 w-3.5" /> Generate Business Plan
              </Button>
            </Link>
            <Link to="/financial-insights">
              <Button variant="outline" size="sm">
                <BarChart3 className="h-3.5 w-3.5 text-[#38BDF8]" /> Analyze Financial Health
              </Button>
            </Link>
            <Link to="/government-schemes">
              <Button variant="outline" size="sm">
                <BookOpenCheck className="h-3.5 w-3.5 text-[#6366F1]" /> Explore Schemes
              </Button>
            </Link>
            <Link to="/documents">
              <Button variant="outline" size="sm">
                <FileCheck2 className="h-3.5 w-3.5 text-[#16A36A]" /> Verify Document
              </Button>
            </Link>
            <Link to="/ai-assistant">
              <Button variant="indigo" size="sm">
                <MessageSquare className="h-3.5 w-3.5" /> Ask AI Assistant
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Interactive Recharts Visualizations driven strictly by PostgreSQL data */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Revenue vs Expenses</CardTitle>
              <CardDescription>Live INR figures from PostgreSQL ledger &amp; profile</CardDescription>
            </CardHeader>
            <CardContent>
              {ledgerSeries.length > 0 ? (
                <RevenueChart data={ledgerSeries} />
              ) : (
                <EmptyState
                  icon={<BarChart3 className="h-5 w-5" />}
                  title="No ledger periods yet"
                  description="Record income/expense transactions in Financial Insights to chart real periods."
                  action={
                    <Link to="/financial-insights">
                      <Button size="sm" variant="primary">Add Transaction</Button>
                    </Link>
                  }
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Business Performance</CardTitle>
              <CardDescription>Revenue &amp; estimated operating surplus</CardDescription>
            </CardHeader>
            <CardContent>
              {ledgerSeries.length > 0 ? (
                <ExpenseChart data={ledgerSeries} />
              ) : (
                <EmptyState
                  icon={<TrendingUp className="h-5 w-5" />}
                  title="Awaiting financial data"
                  description="Complete onboarding or add transactions to visualize performance."
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Expense Breakdown by Category</CardTitle>
              <CardDescription>Aggregated directly from PostgreSQL expense transactions</CardDescription>
            </CardHeader>
            <CardContent>
              {categorySlices.length > 0 ? (
                <RevenueDistributionPie slices={categorySlices} />
              ) : (
                <EmptyState
                  icon={<Wallet className="h-5 w-5" />}
                  title="No expense categories logged yet"
                  description="Log expenses under Financial Insights to see category proportions."
                  action={
                    <Link to="/financial-insights">
                      <Button size="sm" variant="outline">Log Expense</Button>
                    </Link>
                  }
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Financial Growth (Cash Flow)</CardTitle>
              <CardDescription>Cumulative balance across recorded ledger months</CardDescription>
            </CardHeader>
            <CardContent>
              {ledgerSeries.length > 0 ? (
                <ProfitChart data={ledgerSeries} />
              ) : (
                <EmptyState
                  icon={<IndianRupee className="h-5 w-5" />}
                  title="No cash flow history yet"
                  description="Add monthly records or transactions to plot cumulative reserve growth."
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Live Scheme Directory & Recent Alerts */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Live Workspace Summary &amp; Tools</CardTitle>
                <CardDescription>Synced with your PostgreSQL enterprise profile</CardDescription>
              </div>
              <Link
                to="/risk-assessment"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#16A36A] dark:text-[#35C982] hover:underline"
              >
                Run Risk Model <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-lg border border-line bg-surface-subtle/70 p-3.5 space-y-1">
                <p className="font-semibold text-ink">Operating Margin Signal</p>
                <p className="text-ink-muted leading-relaxed">
                  Current operating margin is {marginPct}% ({formatINR(estimatedProfit)} surplus/deficit on {formatINR(effectiveRevenue)}).
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface-subtle/70 p-3.5 space-y-1">
                <p className="font-semibold text-ink">Document Verification &amp; EVM Integrity</p>
                <p className="text-ink-muted leading-relaxed">
                  {documents.length} document(s) currently stored in PostgreSQL ({documents.filter((d) => d.status === "Verified").length} verified).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to="/business-advisor"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A36A] dark:text-[#35C982] hover:underline"
                >
                  <Compass className="h-3.5 w-3.5" /> Hyperlocal Growth Opportunities
                </Link>
                <Link
                  to="/digital-twin"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6366F1] hover:underline"
                >
                  <BarChart3 className="h-3.5 w-3.5" /> Open Business Digital Twin
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>PostgreSQL Scheme Directory</CardTitle>
                  <CardDescription>Verified schemes loaded from backend database</CardDescription>
                </div>
                <Link
                  to="/government-schemes"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:underline"
                >
                  View all <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {schemes.length > 0 ? (
                  schemes.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface-subtle/60 p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">{s.name}</p>
                        <p className="text-ink-muted">{s.department}</p>
                      </div>
                      <StatusBadge tone="indigo">{s.category}</StatusBadge>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-ink-muted">Loading schemes from PostgreSQL...</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Database Notifications</CardTitle>
                <CardDescription>Live notifications persisted in PostgreSQL</CardDescription>
              </CardHeader>
              <CardContent>
                {roleOverview && Array.isArray(roleOverview.recent_alerts) && roleOverview.recent_alerts.length > 0 ? (
                  <ul className="divide-y divide-line">
                    {roleOverview.recent_alerts.map((act) => (
                      <li key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{act.title}</span>
                          <span className="text-[11px] text-ink-muted">
                            {act.created_at.slice(0, 16).replace("T", " ")}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-muted">{act.message}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-muted">
                    No alert notifications recorded in PostgreSQL yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
