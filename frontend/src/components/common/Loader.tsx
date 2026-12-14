import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoaderProps {
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_MAP = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
};

export function Loader({ label = "Loading...", className, size = "md" }: LoaderProps) {
  return (
    <div
      className={cn("flex items-center justify-center gap-2.5 text-sm text-brand-muted", className)}
      role="status"
      aria-live="polite"
    >
      <Loader2 className={cn("animate-spin text-brand-green", SIZE_MAP[size])} />
      <span>{label}</span>
    </div>
  );
}
