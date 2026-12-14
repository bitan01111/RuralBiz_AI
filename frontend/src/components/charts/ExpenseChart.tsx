import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyLedgerPoint } from "@/data/mockData";
import { useChartTheme } from "@/hooks/useChartTheme";
import { formatINR } from "@/utils/formatters";

export function ExpenseChart({ data }: { data: MonthlyLedgerPoint[] }) {
  const ct = useChartTheme();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 12, fill: ct.axisColor }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
          />
          <Tooltip
            formatter={(value) => formatINR(Number(value))}
            contentStyle={ct.tooltipStyle}
          />
          <Legend wrapperStyle={{ fontSize: "12px", color: ct.axisColor }} />
          <Bar dataKey="revenue" name="Monthly Revenue" fill={ct.sky} radius={[5, 5, 0, 0]} />
          <Bar dataKey="profit" name="Estimated Profit" fill={ct.emerald} radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
