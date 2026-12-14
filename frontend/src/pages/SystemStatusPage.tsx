import * as React from "react";
import { RefreshCw, CheckCircle2, Clock, Cpu, Database, Shield } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { KpiCard } from "@/components/common/KpiCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { useChartTheme } from "@/hooks/useChartTheme";
import type { PlatformMetaResponse, ReadinessResponse } from "@/types/platform";

interface SystemStatusPageProps {
  meta?: PlatformMetaResponse;
  readiness?: ReadinessResponse;
  isLoading: boolean;
  error: Error | null;
  onRefresh: () => void;
}

export function SystemStatusPage({
  meta,
  readiness,
  isLoading,
  error,
  onRefresh,
}: SystemStatusPageProps) {
  const ct = useChartTheme();
  const [probeHistory, setProbeHistory] = React.useState<{ check: string; statusOk: number }[]>([]);

  React.useEffect(() => {
    if (readiness) {
      const label = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setProbeHistory((prev) => [
        ...prev.slice(-7),
        { check: label, statusOk: readiness.database.healthy ? 100 : 0 },
      ]);
    }
  }, [readiness]);

  const phaseSummaryData = meta
    ? [
        {
          stage: "Completed",
          count: meta.modules.filter((m) => m.status === "completed").length,
        },
        {
          stage: "Active",
          count: meta.modules.filter((m) => m.status === "active").length,
        },
        {
          stage: "Planned",
          count: meta.modules.filter((m) => m.status === "planned").length,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "System Telemetry" },
        ]}
        title="Architecture & Live Telemetry"
        description="Real-time FastAPI readiness probes, database metadata records, and 10-phase delivery roadmap."
        badge={
          <StatusBadge tone={readiness?.database.healthy ? "success" : "warning"}>
            {readiness?.database.healthy ? "API & DB Connected" : "API Offline / Checking"}
          </StatusBadge>
        }
        actions={
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={isLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh Probes
          </Button>
        }
      />

      {error && (
        <Card className="border-[#EF4444]/35 bg-[#EF4444]/8">
          <CardContent className="pt-5 text-sm text-[#EF4444]">
            Unable to reach backend API: <span className="font-mono">{error.message}</span>. Start
            FastAPI on port 8000 or run Docker Compose to inspect live database telemetry.
          </CardContent>
        </Card>
      )}

      {/* 4 Probe KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Database Engine"
          displayValue={
            isLoading ? "..." : readiness?.database.healthy ? "Connected" : "Unavailable"
          }
          accent={readiness?.database.healthy ? "emerald" : "danger"}
          icon={<Database className="h-5 w-5" />}
          subtitle={<span>Dialect: {readiness?.database.detail ?? "—"}</span>}
        />

        <KpiCard
          label="Redis Cache / Queue"
          displayValue={
            isLoading ? "..." : readiness?.redis.healthy ? "Connected" : "Standby / Optional"
          }
          accent="amber"
          icon={<Clock className="h-5 w-5" />}
          subtitle={<span>Detail: {readiness?.redis.detail ?? "—"}</span>}
        />

        <KpiCard
          label="Security Policy"
          displayValue={meta?.security_controls?.jwt_algorithm ?? "HS256"}
          accent="indigo"
          icon={<Shield className="h-5 w-5" />}
          subtitle={
            <span>Storage: {meta?.security_controls?.document_storage ?? "private_minio_s3"}</span>
          }
        />

        <KpiCard
          label="Delivery Phase"
          displayValue={meta ? `Phase ${meta.current_phase} / ${meta.modules.length}` : "—"}
          accent="sky"
          icon={<Cpu className="h-5 w-5" />}
          subtitle={<span>Environment: {meta?.environment ?? "—"}</span>}
        />
      </div>

      {/* Charts + Metadata */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Delivery Roadmap Distribution</CardTitle>
            <CardDescription>
              Live count of phases by delivery state from `/api/v1/meta/platform`
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {phaseSummaryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={phaseSummaryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
                  <XAxis dataKey="stage" tick={{ fontSize: 12, fill: ct.axisColor }} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: ct.axisColor }} axisLine={false} />
                  <Tooltip contentStyle={ct.tooltipStyle} />
                  <Bar dataKey="count" name="Phases" fill={ct.emerald} radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full w-full" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Live API Availability Probe History</CardTitle>
            <CardDescription>
              Recorded directly from `/api/v1/health/ready` checks in this browser session
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {probeHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={probeHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
                  <XAxis dataKey="check" tick={{ fontSize: 11, fill: ct.axisColor }} axisLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: ct.axisColor }} axisLine={false} />
                  <Tooltip contentStyle={ct.tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="statusOk"
                    name="Health (%)"
                    stroke={ct.sky}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: ct.sky }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full w-full" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Persisted Database Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Persisted Database Metadata</CardTitle>
          <CardDescription>
            Rows verified in `system_metadata` via SQLAlchemy + Alembic
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-ink-muted">
                  <th className="py-2 pr-3 font-medium">Key</th>
                  <th className="py-2 pr-3 font-medium">Value</th>
                  <th className="py-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {meta?.database_metadata.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-medium text-ink">
                      {row.key}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-[#16865B] dark:text-[#27AE75]">
                      {row.value}
                    </td>
                    <td className="py-2.5 text-xs text-ink-muted">{row.description}</td>
                  </tr>
                ))}
                {!meta && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-xs text-ink-muted">
                      Waiting for backend metadata response...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 10-Phase Checklist */}
      <Card>
        <CardHeader>
          <CardTitle>10-Phase Implementation Schedule</CardTitle>
          <CardDescription>
            Each phase requires automated acceptance and regression verification before advancing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {meta?.modules.map((mod) => (
              <div
                key={mod.phase}
                className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle/50 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className={
                      mod.status === "completed" || mod.status === "active"
                        ? "h-4 w-4 text-[#16865B] dark:text-[#27AE75]"
                        : "h-4 w-4 text-ink-muted opacity-40"
                    }
                  />
                  <span className="text-sm font-medium text-ink">
                    Phase {mod.phase}: {mod.name}
                  </span>
                </div>
                <StatusBadge
                  tone={
                    mod.status === "completed"
                      ? "success"
                      : mod.status === "active"
                        ? "info"
                        : "neutral"
                  }
                >
                  {mod.status}
                </StatusBadge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
