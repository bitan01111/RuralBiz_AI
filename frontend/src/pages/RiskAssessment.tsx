import * as React from "react";
import { Brain, ShieldAlert, ShieldCheck } from "lucide-react";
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
import { PageHeader } from "@/components/common/PageHeader";
import { ProgressRing } from "@/components/common/ProgressRing";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { useChartTheme } from "@/hooks/useChartTheme";
import {
  financeMlApi,
  resolveActiveBusinessId,
  type RegisteredModelCard,
  type RiskPredictionResult,
} from "@/services/financeMlService";

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink focus:border-[#16A36A] focus:outline-none";

export function RiskAssessment() {
  const { user, accessToken } = useAppState();
  const { showToast } = useToast();
  const ct = useChartTheme();
  const [businessId, setBusinessId] = React.useState<string | null>(null);
  const [mlResult, setMlResult] = React.useState<RiskPredictionResult | null>(null);
  const [riskModel, setRiskModel] = React.useState<RegisteredModelCard | null>(null);
  const [mlLoading, setMlLoading] = React.useState(false);

  const [inputs, setInputs] = React.useState({
    monthlyRevenue: user.monthlyRevenue,
    monthlyExpenses: user.monthlyExpenses,
    existingLoans: 45000,
    outstandingPayments: 18000,
    stability: "Moderate" as "High" | "Moderate" | "Low",
    marketDemand: "Steady" as "Strong" | "Steady" | "Weak",
    customerDependency: "Balanced" as "Low" | "Balanced" | "Concentrated",
  });

  React.useEffect(() => {
    setInputs((prev) => ({
      ...prev,
      monthlyRevenue: user.monthlyRevenue || prev.monthlyRevenue,
      monthlyExpenses: user.monthlyExpenses || prev.monthlyExpenses,
    }));
  }, [user.monthlyRevenue, user.monthlyExpenses]);

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const idPromise = user.businessId
      ? Promise.resolve(user.businessId)
      : resolveActiveBusinessId(accessToken);

    Promise.all([idPromise, financeMlApi.listModels(accessToken)])
      .then(([bizId, models]) => {
        if (!active) return;
        if (bizId) setBusinessId(bizId);
        const rm = models.find((m) => m.model_name === "risk_classification") ?? null;
        setRiskModel(rm);
      })
      .catch(() => {
        showToast({ title: "Unable to load ML risk registry.", tone: "error" });
      });
    return () => {
      active = false;
    };
  }, [accessToken, user.businessId, showToast]);

  const handleRunMlRisk = async () => {
    if (!accessToken || !businessId) {
      showToast({
        title: "Business profile required",
        description: "Complete business onboarding to persist ML risk predictions to PostgreSQL.",
        tone: "warning",
      });
      return;
    }
    setMlLoading(true);
    try {
      const res = await financeMlApi.runRiskAssessment(accessToken, {
        business_id: businessId,
        monthly_revenue: inputs.monthlyRevenue,
        monthly_expenses: inputs.monthlyExpenses,
        existing_loans: inputs.existingLoans,
        outstanding_payments: inputs.outstandingPayments,
        stability: inputs.stability,
        market_demand: inputs.marketDemand,
        customer_dependency: inputs.customerDependency,
      });
      setMlResult(res);
      showToast({ title: `ML Risk Assessment (${res.risk_category}) saved to database.`, tone: "success" });
    } catch {
      showToast({ title: "Unable to run ML risk model right now.", tone: "error" });
    } finally {
      setMlLoading(false);
    }
  };

  const illustrative = React.useMemo(() => {
    const expenseRatio =
      inputs.monthlyRevenue > 0 ? inputs.monthlyExpenses / inputs.monthlyRevenue : 1.1;
    const debtLoadRatio =
      inputs.monthlyRevenue > 0
        ? (inputs.existingLoans + inputs.outstandingPayments) / (inputs.monthlyRevenue * 3)
        : 0.8;

    const financialRisk = Math.min(
      100,
      Math.max(10, Math.round(expenseRatio * 50 + debtLoadRatio * 45)),
    );
    const operationalRisk =
      inputs.stability === "High" ? 18 : inputs.stability === "Moderate" ? 38 : 68;
    const marketRiskBase =
      inputs.marketDemand === "Strong" ? 18 : inputs.marketDemand === "Steady" ? 36 : 66;
    const dependencyPenalty =
      inputs.customerDependency === "Low" ? 0 : inputs.customerDependency === "Balanced" ? 10 : 24;
    const marketRisk = Math.min(100, marketRiskBase + dependencyPenalty);

    const overall = Math.round(financialRisk * 0.45 + operationalRisk * 0.25 + marketRisk * 0.3);
    const category = overall <= 35 ? "Low" : overall <= 65 ? "Moderate" : "High";

    const trend = [
      { month: "Jul", score: Math.min(100, overall + 9) },
      { month: "Aug", score: Math.min(100, overall + 6) },
      { month: "Sep", score: Math.min(100, overall + 4) },
      { month: "Oct", score: Math.min(100, overall + 2) },
      { month: "Nov", score: Math.min(100, overall + 1) },
      { month: "Dec", score: overall },
    ];

    return { overall, category, financialRisk, operationalRisk, marketRisk, trend };
  }, [inputs]);

  const analysis = React.useMemo(() => {
    if (!mlResult) return illustrative;
    const score = mlResult.overall_score;
    return {
      overall: score,
      category: mlResult.risk_category,
      financialRisk: mlResult.financial_risk,
      operationalRisk: mlResult.operational_risk,
      marketRisk: mlResult.market_risk,
      trend: [
        { month: "Jul", score: Math.min(100, score + 8) },
        { month: "Aug", score: Math.min(100, score + 6) },
        { month: "Sep", score: Math.min(100, score + 4) },
        { month: "Oct", score: Math.min(100, score + 2) },
        { month: "Nov", score: Math.min(100, score + 1) },
        { month: "Dec", score },
      ],
    };
  }, [illustrative, mlResult]);

  const gaugeColor =
    analysis.category === "Low"
      ? ct.emerald
      : analysis.category === "Moderate"
        ? "#F5B942"
        : "#EF4444";

  const mitigations = mlResult?.mitigations?.length
    ? mlResult.mitigations
    : [
        "Maintain an emergency operating reserve covering at least 4–6 weeks of essential expenses.",
        "Reduce discretionary overhead and negotiate bulk supplier discounts to keep expenses below 75% of revenue.",
        "Diversify customer sources across local households, institutional buyers, and seasonal fairs.",
        "Track daily UPI and cash-book receivables to limit overdue credit balances.",
        "Avoid high-cost informal borrowing; evaluate formal MUDRA or cooperative credit facilities.",
      ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Risk Assessment" },
          ]}
          title="Business Risk Assessment"
          description="Evaluate financial, operational, and market risk exposure using trainable XGBoost / LightGBM / RandomForest scoring."
          badge={
            mlResult ? (
              <StatusBadge tone="success">{mlResult.model_version} • Synthetic ML</StatusBadge>
            ) : (
              <StatusBadge tone="warning">Illustrative Simulation (Click Run ML Model)</StatusBadge>
            )
          }
          actions={
            <Button size="sm" isLoading={mlLoading} onClick={handleRunMlRisk}>
              <Brain className="h-3.5 w-3.5" /> Run ML Risk Model
            </Button>
          }
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Risk Parameters</CardTitle>
              <CardDescription>Adjust indicators to simulate enterprise risk</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Monthly Revenue (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={inputs.monthlyRevenue}
                    onChange={(e) =>
                      setInputs({ ...inputs, monthlyRevenue: Number(e.target.value) || 0 })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Monthly Expenses (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={inputs.monthlyExpenses}
                    onChange={(e) =>
                      setInputs({ ...inputs, monthlyExpenses: Number(e.target.value) || 0 })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Existing Loans (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={inputs.existingLoans}
                    onChange={(e) =>
                      setInputs({ ...inputs, existingLoans: Number(e.target.value) || 0 })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">
                    Outstanding Receivables (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={inputs.outstandingPayments}
                    onChange={(e) =>
                      setInputs({ ...inputs, outstandingPayments: Number(e.target.value) || 0 })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Stability</label>
                  <select
                    value={inputs.stability}
                    onChange={(e) =>
                      setInputs({
                        ...inputs,
                        stability: e.target.value as "High" | "Moderate" | "Low",
                      })
                    }
                    className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink"
                  >
                    <option value="High">High</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Market Demand</label>
                  <select
                    value={inputs.marketDemand}
                    onChange={(e) =>
                      setInputs({
                        ...inputs,
                        marketDemand: e.target.value as "Strong" | "Steady" | "Weak",
                      })
                    }
                    className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink"
                  >
                    <option value="Strong">Strong</option>
                    <option value="Steady">Steady</option>
                    <option value="Weak">Weak</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Customer Mix</label>
                  <select
                    value={inputs.customerDependency}
                    onChange={(e) =>
                      setInputs({
                        ...inputs,
                        customerDependency: e.target.value as "Low" | "Balanced" | "Concentrated",
                      })
                    }
                    className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink"
                  >
                    <option value="Low">Diversified</option>
                    <option value="Balanced">Balanced</option>
                    <option value="Concentrated">Concentrated</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>
                {mlResult ? `ML Risk Analysis (${mlResult.model_version})` : "Risk Analysis Output (Illustrative)"}
              </CardTitle>
              <CardDescription>
                {riskModel
                  ? `Active classifier: ${riskModel.algorithm} (Macro F1: ${riskModel.metrics.f1_macro ?? "N/A"}, ROC-AUC: ${riskModel.metrics.roc_auc_ovr ?? "N/A"} on synthetic hold-out)`
                  : "0–100 composite index computed from entered parameters"}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-12 items-center">
              <div className="sm:col-span-5 flex flex-col items-center gap-2">
                <ProgressRing value={analysis.overall} color={gaugeColor} />
                <StatusBadge
                  tone={
                    analysis.category === "Low"
                      ? "success"
                      : analysis.category === "Moderate"
                        ? "warning"
                        : "danger"
                  }
                >
                  {analysis.category} Risk
                </StatusBadge>
              </div>

              <div className="sm:col-span-7 space-y-4">
                {[
                  {
                    label: "Financial Risk",
                    score: analysis.financialRisk,
                    desc: "Expense-to-revenue coverage and existing debt obligations",
                  },
                  {
                    label: "Operational Risk",
                    score: analysis.operationalRisk,
                    desc: "Continuity of operations, stock reliability, and staffing stability",
                  },
                  {
                    label: "Market Risk",
                    score: analysis.marketRisk,
                    desc: "Local demand resilience and customer concentration",
                  },
                ].map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">{item.label}</span>
                      <span className="font-mono font-medium text-ink">{item.score}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-surface-subtle">
                      <div
                        className="h-2 rounded-full transition-all duration-300"
                        style={{
                          width: `${item.score}%`,
                          backgroundColor:
                            item.score <= 35
                              ? ct.emerald
                              : item.score <= 65
                                ? "#F5B942"
                                : "#EF4444",
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-ink-muted">{item.desc}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Risk Trend Chart + Mitigation */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>6-Month Risk Score Trend (Illustrative)</CardTitle>
              <CardDescription>Lower index represents stronger operating resilience</CardDescription>
            </CardHeader>
            <CardContent className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analysis.trend} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: ct.axisColor }} axisLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: ct.axisColor }} axisLine={false} />
                  <Tooltip contentStyle={ct.tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Risk Score"
                    stroke={gaugeColor}
                    fill={gaugeColor}
                    fillOpacity={0.18}
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {analysis.category === "High" ? (
                  <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[#16A36A] dark:text-[#35C982]" />
                )}
                Risk Mitigation Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {mlResult?.early_warnings?.map((warn) => (
                  <li
                    key={warn}
                    className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                  >
                    Early Warning: {warn}
                  </li>
                ))}
                {mitigations.map((tip) => (
                  <li
                    key={tip}
                    className="rounded-lg border border-line bg-surface-subtle/70 px-3.5 py-2.5 text-xs text-ink leading-relaxed"
                  >
                    {tip}
                  </li>
                ))}
              </ul>
              {mlResult?.top_drivers?.length ? (
                <div className="mt-4 space-y-1.5 border-t border-line pt-3">
                  <p className="text-xs font-semibold text-ink">Explainable Top Risk Drivers</p>
                  {mlResult.top_drivers.map((drv) => (
                    <div
                      key={drv.factor}
                      className="flex items-center justify-between text-[11px] text-ink-muted"
                    >
                      <span>{drv.observation}</span>
                      <span className="font-mono text-ink">
                        {(drv.importance * 100).toFixed(0)}% weight
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
