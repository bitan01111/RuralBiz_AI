import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const statusBadgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      tone: {
        success:
          "border-[#16A36A]/25 bg-[#16A36A]/10 text-[#138053] dark:border-[#35C982]/30 dark:bg-[#35C982]/15 dark:text-[#35C982]",
        navy:
          "border-[#10243A]/15 bg-[#10243A]/5 text-[#10243A] dark:border-[#38BDF8]/25 dark:bg-[#38BDF8]/10 dark:text-[#BAE6FD]",
        warning:
          "border-[#F5B942]/35 bg-[#F5B942]/15 text-[#9A630A] dark:border-[#F5B942]/35 dark:bg-[#F5B942]/15 dark:text-[#FCD34D]",
        danger:
          "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#B91C1C] dark:border-[#EF4444]/35 dark:bg-[#EF4444]/15 dark:text-[#FCA5A5]",
        info:
          "border-[#38BDF8]/30 bg-[#38BDF8]/12 text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]",
        violet:
          "border-[#8B5CF6]/30 bg-[#8B5CF6]/12 text-[#6D28D9] dark:border-[#8B5CF6]/30 dark:bg-[#8B5CF6]/15 dark:text-[#C4B5FD]",
        indigo:
          "border-[#6366F1]/30 bg-[#6366F1]/12 text-[#4338CA] dark:border-[#6366F1]/30 dark:bg-[#6366F1]/15 dark:text-[#A5B4FC]",
        neutral:
          "border-line bg-surface-subtle text-ink-muted",
      },
    },
    defaultVariants: {
      tone: "navy",
    },
  },
);

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusBadgeVariants> {}

export function StatusBadge({ className, tone, ...props }: StatusBadgeProps) {
  return <span className={cn(statusBadgeVariants({ tone }), className)} {...props} />;
}
