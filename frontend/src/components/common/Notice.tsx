import { AlertCircle, CheckCircle2, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type NoticeTone = "info" | "warning" | "error" | "success" | "neutral";

const TONES: Record<NoticeTone, { wrap: string; icon: string; Icon: LucideIcon }> = {
  info: {
    wrap: "border-[#d7e0e8] bg-[#f2f6f8] text-[#355166]",
    icon: "text-[#4d6d85]",
    Icon: Info,
  },
  warning: {
    wrap: "border-amber-line bg-amber-soft text-[#6f4f18]",
    icon: "text-amber",
    Icon: TriangleAlert,
  },
  error: {
    wrap: "border-red-line bg-red-soft text-[#7b3529]",
    icon: "text-red",
    Icon: AlertCircle,
  },
  success: {
    wrap: "border-[#c8dccb] bg-green-soft text-[#2c5a40]",
    icon: "text-green",
    Icon: CheckCircle2,
  },
  neutral: {
    wrap: "border-line bg-surface-2 text-ink-soft",
    icon: "text-ink-soft",
    Icon: Info,
  },
};

interface NoticeProps {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon | null;
  className?: string;
  role?: "status" | "alert" | "note";
}

export function Notice({
  tone = "neutral",
  title,
  children,
  action,
  icon,
  className,
  role = "status",
}: NoticeProps) {
  const config = TONES[tone];
  const Icon = icon === null ? null : icon ?? config.Icon;
  return (
    <div
      role={role === "note" ? undefined : role}
      className={cn(
        "flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm leading-relaxed",
        config.wrap,
        className
      )}
    >
      {Icon && <Icon className={cn("mt-0.5 size-4 shrink-0", config.icon)} aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-current">{title}</p>}
        {children && <div className={cn("text-[0.825rem] leading-relaxed", title && "mt-0.5 opacity-90")}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
