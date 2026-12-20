import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getInvestigationStatusMeta } from "@/lib/format";
import type { InvestigationStatus } from "@/types";

interface StatusPillProps {
  status: InvestigationStatus | string;
  className?: string;
  size?: "sm" | "md";
}

export function StatusPill({ status, className, size = "sm" }: StatusPillProps) {
  const meta = getInvestigationStatusMeta(status);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2.5 py-0.5 text-[0.7rem]" : "px-3 py-1 text-xs",
        meta.badgeClass,
        className
      )}
    >
      <span className="relative inline-flex size-1.5 shrink-0" aria-hidden="true">
        <span className={cn("inline-flex size-1.5 rounded-full", meta.dotClass)} />
        {meta.pulse && (
          <span className={cn("pulse-dot absolute inset-0 rounded-full", meta.dotClass)} />
        )}
      </span>
      {meta.label}
    </span>
  );
}

interface StatusLabelProps {
  status: InvestigationStatus | string;
  children?: ReactNode;
  className?: string;
}

/** Compact inline status with an accessible text label (not color-only). */
export function StatusLabel({ status, children, className }: StatusLabelProps) {
  const meta = getInvestigationStatusMeta(status);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft", className)}>
      <span className="relative flex size-2" aria-hidden="true">
        <span className={cn("size-2 rounded-full", meta.dotClass)} />
        {meta.pulse && <span className={cn("pulse-dot absolute inset-0 rounded-full", meta.dotClass)} />}
      </span>
      {children ?? meta.label}
    </span>
  );
}
