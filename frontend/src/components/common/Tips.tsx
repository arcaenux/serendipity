import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface TipButtonProps extends ButtonProps {
  label: string;
  side?: "top" | "right" | "bottom" | "left";
}

export function TipButton({ label, side = "bottom", children, ...props }: TipButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/55 px-6 py-12 text-center " +
        (className ?? "")
      }
    >
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-surface-3 text-ink-soft ring-1 ring-line">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h3 className="font-serif text-xl font-medium text-ink-strong">{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{description}</p>
      )}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

interface MetricTileProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: "default" | "olive" | "sage" | "clay";
  className?: string;
}

const METRIC_TONES = {
  default: "bg-surface-3 text-ink-soft",
  olive: "bg-olive-soft text-olive-strong",
  sage: "bg-sage-soft text-sage-ink",
  clay: "bg-clay-soft text-clay",
} as const;

export function MetricTile({ label, value, hint, icon: Icon, tone = "default", className }: MetricTileProps) {
  return (
    <div
      className={
        "rounded-xl border border-line-soft bg-surface px-3.5 py-3 " + (className ?? "")
      }
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
        {Icon && (
          <span
            className={`inline-flex size-6 items-center justify-center rounded-md ${METRIC_TONES[tone]}`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-1.5 font-serif text-[1.45rem] leading-none font-medium text-ink-strong">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

export { Button };
