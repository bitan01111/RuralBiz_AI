import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyLedgerPoint, RevenueCategorySlice } from "@/data/mockData";
import { useChartTheme } from "@/hooks/useChartTheme";
import { formatINR } from "@/utils/formatters";

export function ProfitChart({ data }: { data: MonthlyLedgerPoint[] }) {
  const ct = useChartTheme();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="cashFlowFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={ct.violet} stopOpacity={0.35} />
              <stop offset="95%" stopColor={ct.emerald} stopOpacity={0.03} />
            </linearGradient>
          </defs>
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
          <Area
            type="monotone"
            dataKey="cashBalance"
            name="Cumulative Cash Flow"
            stroke={ct.violet}
            fill="url(#cashFlowFill)"
            strokeWidth={2.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const SLICE_PALETTE = ["#16A36A", "#38BDF8", "#6366F1", "#F5B942"];

export function RevenueDistributionPie({ slices }: { slices: RevenueCategorySlice[] }) {
  const ct = useChartTheme();

  return (
    <div className="h-64 w-full flex flex-col sm:flex-row items-center gap-4">
      <div className="h-52 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={78}
              paddingAngle={3}
              stroke="none"
            >
              {slices.map((entry, idx) => (
                <Cell key={entry.name} fill={SLICE_PALETTE[idx % SLICE_PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatINR(Number(value))}
              contentStyle={ct.tooltipStyle}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="w-full sm:w-1/2 space-y-2.5 text-xs">
        {slices.map((slice, idx) => (
          <div key={slice.name} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: SLICE_PALETTE[idx % SLICE_PALETTE.length] }}
              />
              <span className="truncate text-ink">{slice.name}</span>
            </div>
            <span className="font-mono font-semibold text-ink shrink-0">
              {formatINR(slice.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
