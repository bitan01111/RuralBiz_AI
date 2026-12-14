import { cn } from "@/lib/utils";

interface BrandLogoProps {
  showTagline?: boolean;
  darkSurface?: boolean;
  className?: string;
}

export function BrandLogo({
  showTagline = false,
  darkSurface = false,
  className,
}: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="rbLogoBg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10243A" />
            <stop offset="100%" stopColor="#1A3B5C" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="9" fill="url(#rbLogoBg)" />
        <path
          d="M9.5 24.5V19.5M15 24.5V15.5M20.5 24.5V13"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M26 24.5V14.5"
          stroke="#35C982"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="26" cy="10.5" r="2.4" fill="#38BDF8" />
      </svg>
      <div className="leading-tight">
        <div className="flex items-baseline gap-1">
          <span
            className={cn(
              "font-display text-lg font-bold tracking-tight",
              darkSurface ? "text-white" : "text-ink",
            )}
          >
            RuralBiz
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#16A36A] dark:text-[#35C982]">
            AI
          </span>
        </div>
        {showTagline && (
          <p
            className={cn(
              "text-[11px] font-medium tracking-wide",
              darkSurface ? "text-slate-300" : "text-ink-muted",
            )}
          >
            Plan &bull; Grow &bull; Prosper
          </p>
        )}
      </div>
    </div>
  );
}
