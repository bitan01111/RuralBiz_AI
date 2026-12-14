import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyLedgerPoint } from "@/data/mockData";
import { useChartTheme } from "@/hooks/useChartTheme";
import { formatINR } from "@/utils/formatters";

export function RevenueChart({ data }: { data: MonthlyLedgerPoint[] }) {
  const ct = useChartTheme();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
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
          <Line
            type="monotone"
            dataKey="revenue"
            name="Revenue (INR)"
            stroke={ct.emerald}
            strokeWidth={2.75}
            dot={{ r: 3.5, fill: ct.emerald }}
            activeDot={{ r: 5.5 }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            name="Expenses (INR)"
            stroke={ct.indigo}
            strokeWidth={2.25}
            dot={{ r: 3, fill: ct.indigo }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
