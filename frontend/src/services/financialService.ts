import type { MonthlyLedgerPoint } from "@/data/mockData";

export interface FinancialProjectionInput {
  investmentAmount: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  expectedGrowthRatePct: number;
}

export interface FinancialProjectionResult {
  monthlyProfit: number;
  annualRevenueEstimate: number;
  annualProfitEstimate: number;
  profitMarginPct: number;
  breakEvenMonths: number | null;
  recommendations: string[];
}

export function calculateFinancialProjections(
  input: FinancialProjectionInput,
): FinancialProjectionResult {
  const monthlyProfit = input.monthlyRevenue - input.monthlyExpenses;
  const profitMarginPct =
    input.monthlyRevenue > 0 ? (monthlyProfit / input.monthlyRevenue) * 100 : 0;

  const monthlyGrowthFactor = 1 + Math.max(-0.5, input.expectedGrowthRatePct / 100);
  let annualRevenueEstimate = 0;
  let annualProfitEstimate = 0;
  let projectedRev = input.monthlyRevenue;

  for (let month = 0; month < 12; month++) {
    annualRevenueEstimate += projectedRev;
    // Assume expenses grow at 60% of revenue growth rate due to partial fixed-cost leverage
    const projectedExp =
      input.monthlyExpenses * Math.pow(1 + (monthlyGrowthFactor - 1) * 0.6, month);
    annualProfitEstimate += projectedRev - projectedExp;
    projectedRev *= monthlyGrowthFactor;
  }

  const breakEvenMonths =
    monthlyProfit > 0 && input.investmentAmount > 0
      ? Math.ceil(input.investmentAmount / monthlyProfit)
      : null;

  const recommendations: string[] = [];
  if (monthlyProfit <= 0) {
    recommendations.push(
      "Projected monthly expenses match or exceed revenue. Focus on trimming low-margin inventory or adjusting pricing before adding debt.",
    );
  } else if (profitMarginPct < 15) {
    recommendations.push(
      "Estimated operating margin is under 15%. Review freight, spoilage, and wholesale supplier terms to build resilience.",
    );
  } else {
    recommendations.push(
      "Healthy estimated operating margin above 15%. Consider reinvesting 25% of monthly surplus into fast-moving stock.",
    );
  }

  if (breakEvenMonths && breakEvenMonths > 24) {
    recommendations.push(
      "Estimated capital payback exceeds 24 months. Explore subsidy-linked schemes (e.g., PMEGP) to lower upfront debt burden.",
    );
  } else if (breakEvenMonths) {
    recommendations.push(
      `At current assumptions, estimated initial investment payback is approximately ${breakEvenMonths} months (illustrative estimate).`,
    );
  }

  recommendations.push(
    "Figures above are arithmetic projections based on your inputs—not guaranteed business outcomes.",
  );

  return {
    monthlyProfit,
    annualRevenueEstimate: Math.round(annualRevenueEstimate),
    annualProfitEstimate: Math.round(annualProfitEstimate),
    profitMarginPct,
    breakEvenMonths,
    recommendations,
  };
}

export function exportLedgerCsv(rows: MonthlyLedgerPoint[], businessName: string): void {
  const header = "Month,Revenue (INR),Expenses (INR),Profit (INR),Cash Balance (INR)";
  const lines = rows.map(
    (r) => `${r.month},${r.revenue},${r.expenses},${r.profit},${r.cashBalance}`,
  );
  const csvContent = [
    `# RuralBiz AI Financial Summary (Demonstration Ledger) - ${businessName}`,
    header,
    ...lines,
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "ruralbiz-financial-report.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
