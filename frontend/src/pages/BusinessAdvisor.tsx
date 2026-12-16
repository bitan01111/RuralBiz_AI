import * as React from "react";
import { Compass, Download, FileText, Printer, RefreshCw } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import {
  type AdvisorReport,
  generateBusinessAdvisoryReport,
  listSavedBusinessPlans,
  type OpportunityQueryResult,
  queryHyperlocalOpportunities,
} from "@/services/advisorService";
import { formatINR } from "@/utils/formatters";

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none";

export function BusinessAdvisor() {
  const { user, accessToken, authMode } = useAppState();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = React.useState<"plan" | "opportunities">("plan");

  const [form, setForm] = React.useState({
    title: `${user.businessName} Growth Plan`,
    businessCategory: user.businessCategory,
    businessLocation: user.businessLocation,
    initialInvestment: String(user.initialInvestment),
    monthlyRevenue: String(user.monthlyRevenue),
    monthlyExpenses: String(user.monthlyExpenses),
    challenges: "Seasonal inventory stockouts and rising wholesale freight costs",
    goals: "Increase monthly net surplus by 15% and qualify for formal MUDRA working capital",
  });
  const [loading, setLoading] = React.useState(false);
  const [report, setReport] = React.useState<AdvisorReport | null>(null);
  const [savedPlans, setSavedPlans] = React.useState<AdvisorReport[]>([]);

  const [oppQuery, setOppQuery] = React.useState({
    state: user.state,
    district: user.district,
    capital: String(user.initialInvestment),
    sector: user.businessCategory,
    resources: "farming, village-market, livestock",
  });
  const [oppResult, setOppResult] = React.useState<OpportunityQueryResult | null>(null);
  const [oppLoading, setOppLoading] = React.useState(false);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const result = await generateBusinessAdvisoryReport(
        {
          title: form.title,
          businessCategory: form.businessCategory,
          businessLocation: form.businessLocation,
          state: user.state,
          district: user.district,
          initialInvestment: Number(form.initialInvestment) || 0,
          monthlyRevenue: Number(form.monthlyRevenue) || 0,
          monthlyExpenses: Number(form.monthlyExpenses) || 0,
          challenges: form.challenges,
          goals: form.goals,
        },
        accessToken,
      );
      setReport(result);
      if (accessToken) {
        const list = await listSavedBusinessPlans(accessToken);
        setSavedPlans(list);
      }
      showToast({
        title: "Business Plan Saved to PostgreSQL",
        description: "Persisted via Phase 3 advisory API.",
        tone: "success",
      });
    } catch {
      showToast({
        title: "Could not generate business plan",
        description: "Please verify your backend PostgreSQL connection.",
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpportunitySearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setOppLoading(true);
    try {
      const res = await queryHyperlocalOpportunities(
        {
          state: oppQuery.state,
          district: oppQuery.district,
          available_capital_inr: Number(oppQuery.capital) || 0,
          preferred_sector: oppQuery.sector,
          local_resources: oppQuery.resources
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        authMode === "api" ? accessToken : null,
      );
      setOppResult(res);
    } finally {
      setOppLoading(false);
    }
  };

  React.useEffect(() => {
    setForm((prev) => ({
      ...prev,
      title: user.businessName ? `${user.businessName} Growth Plan` : prev.title,
      businessCategory: user.businessCategory || prev.businessCategory,
      businessLocation: user.businessLocation || prev.businessLocation,
      initialInvestment: String(user.initialInvestment || 50000),
      monthlyRevenue: String(user.monthlyRevenue || 25000),
      monthlyExpenses: String(user.monthlyExpenses || 15000),
    }));
    setOppQuery((prev) => ({
      ...prev,
      state: user.state || prev.state,
      district: user.district || prev.district,
      capital: String(user.initialInvestment || 50000),
      sector: user.businessCategory || prev.sector,
    }));
  }, [
    user.businessName,
    user.businessCategory,
    user.businessLocation,
    user.initialInvestment,
    user.monthlyRevenue,
    user.monthlyExpenses,
    user.state,
    user.district,
  ]);

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    listSavedBusinessPlans(accessToken)
      .then((list) => {
        if (!active) return;
        setSavedPlans(list);
        if (list.length > 0) {
          setReport(list[0]);
        }
      })
      .catch(() => undefined);
    void handleOpportunitySearch();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleDownload = () => {
    if (!report) return;
    const text = [
      `RURALBIZ AI — ${report.title.toUpperCase()}`,
      `Generated: ${report.generatedAt} (${report.sourceMode.toUpperCase()})`,
      `Disclaimer: ${report.disclaimer}`,
      "",
      `1. BUSINESS OVERVIEW\n${report.sections.overview}`,
      `\n2. CURRENT PERFORMANCE\n${report.sections.performance}`,
      `\n3. EQUIPMENT PLAN\n${report.equipmentItems.map((e) => `- ${e.item}: ${formatINR(e.estimated_cost_inr)}`).join("\n")}`,
      `\n4. GROWTH OPPORTUNITIES\n- ${report.sections.opportunities.join("\n- ")}`,
      `\n5. FINANCIAL RECOMMENDATIONS\n- ${report.sections.financialRecommendations.join("\n- ")}`,
      `\n6. MARKETING CHANNELS\n- ${report.marketingChannels.join("\n- ")}`,
      `\n7. ACTION PLAN\n${report.sections.actionPlan.map((a) => `- ${a.timeline}: ${a.action}`).join("\n")}`,
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ruralbiz-business-plan.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Business Advisor" },
          ]}
          title="AI Business Advisor & Plan Generator"
          description="Generate itemized business plans (investment, equipment, expenses, marketing) and score hyperlocal opportunities."
          badge={
            <StatusBadge tone={report?.sourceMode === "api" ? "success" : "warning"}>
              {report?.sourceMode === "api"
                ? "API Persisted • Synthetic Benchmark"
                : "Deterministic Benchmark"}
            </StatusBadge>
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <div className="inline-flex rounded-lg border border-line bg-surface p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("plan")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === "plan"
                      ? "bg-[#10243A] text-white dark:bg-[#16A36A]"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Business Plan Generator
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("opportunities")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === "opportunities"
                      ? "bg-[#10243A] text-white dark:bg-[#16A36A]"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Hyperlocal Opportunities
                </button>
              </div>

              {activeTab === "plan" && report && (
                <>
                  <Button variant="outline" size="sm" onClick={() => void handleGenerate()}>
                    <RefreshCw className="h-3.5 w-3.5" /> Generate New Report
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDownload}>
                    <Download className="h-3.5 w-3.5" /> Download Report
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" /> Print Report
                  </Button>
                </>
              )}
            </div>
          }
        />

        {activeTab === "opportunities" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-4 h-fit">
              <CardHeader>
                <CardTitle>Hyperlocal Intelligence Query</CardTitle>
                <CardDescription>
                  Score regional business fit using district, capital, and available local resources
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleOpportunitySearch} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">State</label>
                      <input
                        type="text"
                        required
                        value={oppQuery.state}
                        onChange={(e) => setOppQuery({ ...oppQuery, state: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">District</label>
                      <input
                        type="text"
                        required
                        value={oppQuery.district}
                        onChange={(e) => setOppQuery({ ...oppQuery, district: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-ink">Available Capital (INR)</label>
                    <input
                      type="number"
                      min={0}
                      value={oppQuery.capital}
                      onChange={(e) => setOppQuery({ ...oppQuery, capital: e.target.value })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-ink">Preferred Sector</label>
                    <input
                      type="text"
                      value={oppQuery.sector}
                      onChange={(e) => setOppQuery({ ...oppQuery, sector: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-ink">
                      Local Resources (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={oppQuery.resources}
                      onChange={(e) => setOppQuery({ ...oppQuery, resources: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <Button type="submit" variant="primary" className="w-full" isLoading={oppLoading}>
                    <Compass className="h-4 w-4" /> Score Local Opportunities
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-4 lg:col-span-8">
              {oppResult && (
                <>
                  <div className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                    <strong className="text-ink">Benchmark Notice:</strong>{" "}
                    {oppResult.benchmark_notice}
                  </div>
                  {oppResult.opportunities.map((opp) => (
                    <Card key={opp.opportunity_id} className="overflow-hidden">
                      <div className="h-1 bg-gradient-to-r from-[#16A36A] via-[#38BDF8] to-[#6366F1]" />
                      <CardHeader className="pb-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <StatusBadge tone="indigo" className="mb-1">
                              {opp.sector}
                            </StatusBadge>
                            <CardTitle>{opp.title}</CardTitle>
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-lg font-bold text-[#16A36A] dark:text-[#35C982]">
                              {opp.fit_score} / 100
                            </span>
                            <p className="text-[11px] text-ink-muted">Hyperlocal Fit Score</p>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs">
                        <p className="text-ink-muted">{opp.demand_drivers}</p>
                        <div className="grid gap-3 sm:grid-cols-3 rounded-lg bg-surface-subtle p-3">
                          <div>
                            <p className="text-ink-muted">Capital Range</p>
                            <p className="font-mono font-semibold text-ink">
                              {formatINR(opp.min_capital_inr)} –{" "}
                              {formatINR(opp.recommended_capital_inr)}
                            </p>
                          </div>
                          <div>
                            <p className="text-ink-muted">Est. Monthly Revenue</p>
                            <p className="font-mono font-semibold text-ink">
                              {formatINR(opp.estimated_monthly_revenue_inr)}
                            </p>
                          </div>
                          <div>
                            <p className="text-ink-muted">Est. Monthly Profit</p>
                            <p className="font-mono font-semibold text-[#16A36A] dark:text-[#35C982]">
                              {formatINR(opp.estimated_monthly_profit_inr)} ({opp.typical_margin_pct}%)
                            </p>
                          </div>
                        </div>
                        <p className="text-ink">
                          <strong>Capital Readiness:</strong> {opp.capital_readiness_note}
                        </p>
                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setForm((prev) => ({
                                ...prev,
                                title: opp.title,
                                businessCategory: opp.sector,
                                initialInvestment: String(opp.recommended_capital_inr),
                                monthlyRevenue: String(opp.estimated_monthly_revenue_inr),
                                monthlyExpenses: String(
                                  opp.estimated_monthly_revenue_inr - opp.estimated_monthly_profit_inr,
                                ),
                              }));
                              setActiveTab("plan");
                            }}
                          >
                            Use in Business Plan
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <Card>
                <CardHeader>
                  <CardTitle>Business Plan Inputs</CardTitle>
                  <CardDescription>Adjust figures to generate &amp; save plan</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleGenerate} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">Plan Title</label>
                      <input
                        type="text"
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">Business Category</label>
                      <input
                        type="text"
                        required
                        value={form.businessCategory}
                        onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">Business Location</label>
                      <input
                        type="text"
                        required
                        value={form.businessLocation}
                        onChange={(e) => setForm({ ...form, businessLocation: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-ink">Initial Capital (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={form.initialInvestment}
                          onChange={(e) => setForm({ ...form, initialInvestment: e.target.value })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-ink">Monthly Revenue (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={form.monthlyRevenue}
                          onChange={(e) => setForm({ ...form, monthlyRevenue: e.target.value })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">Monthly Expenses (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={form.monthlyExpenses}
                        onChange={(e) => setForm({ ...form, monthlyExpenses: e.target.value })}
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">Business Challenges</label>
                      <textarea
                        rows={2}
                        value={form.challenges}
                        onChange={(e) => setForm({ ...form, challenges: e.target.value })}
                        className="w-full rounded-lg border border-line bg-surface p-2.5 text-sm text-ink focus:border-[#16A36A] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-ink">Future Goals</label>
                      <textarea
                        rows={2}
                        value={form.goals}
                        onChange={(e) => setForm({ ...form, goals: e.target.value })}
                        className="w-full rounded-lg border border-line bg-surface p-2.5 text-sm text-ink focus:border-[#16A36A] focus:outline-none"
                      />
                    </div>
                    <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
                      <FileText className="h-4 w-4" /> Generate Business Insights
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {savedPlans.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Saved Plans ({savedPlans.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {savedPlans.map((p) => (
                      <button
                        key={p.id ?? p.title}
                        type="button"
                        onClick={() => setReport(p)}
                        className="w-full rounded-lg border border-line bg-surface-subtle p-2.5 text-left hover:border-[#16A36A]"
                      >
                        <p className="font-semibold text-ink">{p.title}</p>
                        <p className="text-ink-muted">
                          Surplus: {formatINR(p.estimatedMonthlyProfit)}/mo
                        </p>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="space-y-4 lg:col-span-8">
              {report && (
                <>
                  <div className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                    <strong className="text-ink">Advisory Notice:</strong> {report.disclaimer}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">1. Business Overview</CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm text-ink-muted leading-relaxed">
                        {report.sections.overview}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">2. Current Performance</CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm text-ink-muted leading-relaxed">
                        {report.sections.performance}
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">Equipment &amp; Capex Estimate</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="divide-y divide-line text-xs">
                          {report.equipmentItems.map((eq) => (
                            <li key={eq.item} className="flex justify-between py-2 gap-2">
                              <span className="text-ink">{eq.item}</span>
                              <span className="font-mono font-semibold text-ink shrink-0">
                                {formatINR(eq.estimated_cost_inr)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">Monthly Operating Expenses</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="divide-y divide-line text-xs">
                          {report.expenseBreakdown.map((ex) => (
                            <li key={ex.category} className="flex justify-between py-2 gap-2">
                              <span className="text-ink">{ex.category}</span>
                              <span className="font-mono font-semibold text-ink shrink-0">
                                {formatINR(ex.monthly_inr)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">3. Growth Opportunities</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-muted">
                        {report.sections.opportunities.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">
                        4. Financial &amp; Marketing Recommendations
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-muted">
                        {report.sections.financialRecommendations.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      {report.marketingChannels.length > 0 && (
                        <div className="rounded-lg bg-surface-subtle p-3 text-xs space-y-1">
                          <p className="font-semibold text-ink">Marketing Channels</p>
                          <ul className="list-disc pl-5 text-ink-muted space-y-1">
                            {report.marketingChannels.map((ch) => (
                              <li key={ch}>{ch}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">5. Market Demand Insights</CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm text-ink-muted leading-relaxed">
                        {report.sections.marketDemand}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">6. Suggested Improvements</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-muted">
                          {report.sections.improvements.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">7. Action Plan</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="divide-y divide-line">
                        {report.sections.actionPlan.map((step) => (
                          <div
                            key={step.timeline}
                            className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:gap-4"
                          >
                            <span className="w-28 shrink-0 font-mono text-xs font-semibold text-[#16A36A] dark:text-[#35C982]">
                              {step.timeline}
                            </span>
                            <span className="text-sm text-ink">{step.action}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
