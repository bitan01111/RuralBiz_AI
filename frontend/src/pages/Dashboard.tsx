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
import { KpiCard } from "@/components/common/KpiCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaggerGrid, StaggerItem } from "@/components/motion/MotionPrimitives";
import { type UserRole, useAppState } from "@/context/AppStateContext";
import {
  ADVISOR_BENCHMARK_METRICS,
  DEMO_AI_INSIGHTS,
  DEMO_BUSINESS_SUMMARY,
  DEMO_MONTHLY_LEDGER,
  DEMO_RECENT_ACTIVITIES,
  DEMO_REVENUE_DISTRIBUTION,
  SAMPLE_GOVERNMENT_SCHEMES,
} from "@/data/mockData";
import { formatINR } from "@/utils/formatters";

export function Dashboard() {
  const { user, activeRole, setActiveRole, documents } = useAppState();

  const estimatedProfit = user.monthlyRevenue - user.monthlyExpenses;
  const riskScore = DEMO_BUSINESS_SUMMARY.riskScore;
  const marginPct =
    user.monthlyRevenue > 0 ? ((estimatedProfit / user.monthlyRevenue) * 100).toFixed(1) : "0.0";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Dashboard" }]}
          title="Welcome back! Let's grow your business with RuralBiz AI."
          description={`${user.businessName} • ${user.businessCategory} • ${user.businessLocation}`}
          badge={<StatusBadge tone="neutral">Sample Demonstration Data</StatusBadge>}
          actions={
            <div className="inline-flex rounded-lg border border-line bg-surface p-1">
              {(["Entrepreneur", "Advisor", "Admin"] as UserRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setActiveRole(role)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeRole === role
                      ? "bg-[#10243A] text-white dark:bg-[#16A36A]"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          }
        />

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
                      ? `Advisor Portfolio View (${ADVISOR_BENCHMARK_METRICS.advisorAssignedCount} Sample Micro-Enterprises)`
                      : `Platform Admin & Verifier Overview (${documents.length} Active Document Records)`}
                  </p>
                  <p className="text-xs text-ink-muted">{ADVISOR_BENCHMARK_METRICS.demoNotice}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link to="/documents">
                  <Button variant="outline" size="sm">
                    Review Verifications ({ADVISOR_BENCHMARK_METRICS.pendingVerificationsCount})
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

        {/* 4 Animated Colourful KPI Cards */}
        <StaggerGrid className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StaggerItem>
            <KpiCard
              label="Monthly Revenue (Demo)"
              value={user.monthlyRevenue}
              formatter={(v) => formatINR(v)}
              accent="emerald"
              icon={<IndianRupee className="h-5 w-5" />}
              subtitle={
                <span className="inline-flex items-center gap-1 font-medium text-[#16A36A] dark:text-[#35C982]">
                  <TrendingUp className="h-3.5 w-3.5" /> +7.8% vs prior month
                </span>
              }
              badge={<StatusBadge tone="success">INR</StatusBadge>}
            />
          </StaggerItem>

          <StaggerItem>
            <KpiCard
              label="Monthly Expenses (Demo)"
              value={user.monthlyExpenses}
              formatter={(v) => formatINR(v)}
              accent="indigo"
              icon={<Wallet className="h-5 w-5" />}
              subtitle={
                <span className="inline-flex items-center gap-1 font-medium text-[#D97706] dark:text-[#FCD34D]">
                  <TrendingDown className="h-3.5 w-3.5" /> 70.7% of revenue
                </span>
              }
              badge={<StatusBadge tone="indigo">Operating</StatusBadge>}
            />
          </StaggerItem>

          <StaggerItem>
            <KpiCard
              label="Estimated Profit (Demo)"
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
              label="Business Risk Score (Illustrative)"
              displayValue={`${riskScore} / 100`}
              accent="amber"
              icon={<ShieldAlert className="h-5 w-5" />}
              subtitle={<span>Lower score = lower risk</span>}
              badge={<StatusBadge tone="success">{DEMO_BUSINESS_SUMMARY.riskCategory} Risk</StatusBadge>}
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

        {/* 4 Interactive Recharts Visualizations */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Revenue vs Expenses</CardTitle>
              <CardDescription>6-month sample INR trend (Demonstration Data)</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart data={DEMO_MONTHLY_LEDGER} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Business Performance</CardTitle>
              <CardDescription>Monthly revenue &amp; estimated net profit</CardDescription>
            </CardHeader>
            <CardContent>
              <ExpenseChart data={DEMO_MONTHLY_LEDGER} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Revenue Distribution</CardTitle>
              <CardDescription>Breakdown across rural product lines (Sample)</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueDistributionPie slices={DEMO_REVENUE_DISTRIBUTION} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Financial Growth (Cash Flow)</CardTitle>
              <CardDescription>Cumulative operating cash reserve trajectory</CardDescription>
            </CardHeader>
            <CardContent>
              <ProfitChart data={DEMO_MONTHLY_LEDGER} />
            </CardContent>
          </Card>
        </div>

        {/* Insights, Scheme Recommendations & Recent Activities */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>AI Business Insights &amp; Growth Opportunities</CardTitle>
                <CardDescription>
                  Illustrative recommendations based on sample ledger patterns
                </CardDescription>
              </div>
              <Link
                to="/risk-assessment"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#16A36A] dark:text-[#35C982] hover:underline"
              >
                Risk details <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {DEMO_AI_INSIGHTS.map((insight) => (
                <div
                  key={insight.id}
                  className="rounded-lg border border-line bg-surface-subtle/70 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{insight.title}</p>
                    <StatusBadge tone={insight.tone}>Advisory</StatusBadge>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">{insight.description}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Scheme Recommendations</CardTitle>
                  <CardDescription>Reference programs aligned to micro-enterprises</CardDescription>
                </div>
                <Link
                  to="/government-schemes"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:underline"
                >
                  View all <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {SAMPLE_GOVERNMENT_SCHEMES.slice(0, 2).map((s) => (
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
                ))}
                <Link
                  to="/business-advisor"
                  className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-[#16A36A] dark:text-[#35C982] hover:underline"
                >
                  <Compass className="h-3.5 w-3.5" /> Explore Hyperlocal Growth Opportunities
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activities</CardTitle>
                <CardDescription>Latest workspace &amp; verification actions</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-line">
                  {DEMO_RECENT_ACTIVITIES.map((act) => (
                    <li key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">{act.title}</span>
                        <span className="text-[11px] text-ink-muted">{act.timestamp}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">{act.detail}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
