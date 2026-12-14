import * as React from "react";
import { cn } from "@/lib/utils";
import { AnimatedCounter } from "@/components/motion/MotionPrimitives";

export type KpiAccent = "emerald" | "sky" | "indigo" | "amber" | "violet" | "danger";

const ACCENT_MAP: Record<
  KpiAccent,
  { bar: string; iconBg: string; tintBg: string }
> = {
  emerald: {
    bar: "from-[#16A36A] to-[#35C982]",
    iconBg: "bg-[#16A36A]/12 text-[#16A36A] dark:bg-[#35C982]/15 dark:text-[#35C982]",
    tintBg: "hover:border-[#16A36A]/40",
  },
  sky: {
    bar: "from-[#0284C7] to-[#38BDF8]",
    iconBg: "bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8]",
    tintBg: "hover:border-[#38BDF8]/45",
  },
  indigo: {
    bar: "from-[#6366F1] to-[#8B5CF6]",
    iconBg: "bg-[#6366F1]/12 text-[#6366F1] dark:text-[#A5B4FC]",
    tintBg: "hover:border-[#6366F1]/45",
  },
  violet: {
    bar: "from-[#7C3AED] to-[#A78BFA]",
    iconBg: "bg-[#8B5CF6]/15 text-[#7C3AED] dark:text-[#C4B5FD]",
    tintBg: "hover:border-[#8B5CF6]/45",
  },
  amber: {
    bar: "from-[#D97706] to-[#F5B942]",
    iconBg: "bg-[#F5B942]/18 text-[#B45309] dark:text-[#FCD34D]",
    tintBg: "hover:border-[#F5B942]/45",
  },
  danger: {
    bar: "from-[#DC2626] to-[#F87171]",
    iconBg: "bg-[#EF4444]/15 text-[#DC2626] dark:text-[#FCA5A5]",
    tintBg: "hover:border-[#EF4444]/45",
  },
};

interface KpiCardProps {
  label: string;
  value?: number;
  displayValue?: string;
  formatter?: (val: number) => string;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  icon: React.ReactNode;
  accent?: KpiAccent;
  className?: string;
}

export function KpiCard({
  label,
  value,
  displayValue,
  formatter,
  subtitle,
  badge,
  icon,
  accent = "emerald",
  className,
}: KpiCardProps) {
  const styles = ACCENT_MAP[accent];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:shadow-elevated",
        styles.tintBg,
        className,
      )}
    >
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", styles.bar)} />
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium text-ink-muted">{label}</p>
          <p className="font-mono text-2xl font-bold tracking-tight text-ink">
            {displayValue !== undefined ? (
              displayValue
            ) : value !== undefined ? (
              <AnimatedCounter value={value} formatter={formatter} />
            ) : (
              "—"
            )}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            styles.iconBg,
          )}
        >
          {icon}
        </div>
      </div>

      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <div className="text-ink-muted truncate">{subtitle}</div>
          {badge}
        </div>
      )}
    </div>
  );
}
