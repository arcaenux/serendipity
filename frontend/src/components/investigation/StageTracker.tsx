import {
  Check,
  Clock3,
  LoaderCircle,
  Minus,
  Waypoints,
  X,
  type LucideIcon,
} from "lucide-react";
import { getStageStatusLabel, formatElapsedClock, formatDuration } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { STAGE_DEFS } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { InvestigationStatus, Stage, StageStatus } from "@/types";

interface StageTrackerProps {
  stages: Stage[];
  status: InvestigationStatus | string;
  startedAt?: string;
  durationMs?: number | null;
  className?: string;
}

const CARD_STYLES: Record<StageStatus, string> = {
  completed: "border-line bg-surface",
  in_progress: "border-olive/50 bg-olive-soft/40 ring-1 ring-olive/15",
  failed: "border-red-line bg-red-soft/40",
  skipped: "border-dashed border-line-strong bg-surface-2/50",
  waiting: "border-line-soft bg-surface-2/40",
};

const CIRCLE_STYLES: Record<StageStatus, string> = {
  completed: "border-[#c8dccb] bg-green-soft text-green",
  in_progress: "border-[#e2d2ab] bg-olive-soft text-olive-strong",
  failed: "border-red-line bg-red-soft text-red",
  skipped: "border-line bg-surface-3 text-muted-foreground",
  waiting: "border-line bg-surface text-muted-foreground",
};

const LABEL_STYLES: Record<StageStatus, string> = {
  completed: "text-ink-strong",
  in_progress: "text-ink-strong",
  failed: "text-red",
  skipped: "text-muted-foreground",
  waiting: "text-ink-soft",
};

function StageStatusIcon({ status }: { status: StageStatus }) {
  let Icon: LucideIcon = Clock3;
  if (status === "completed") Icon = Check;
  else if (status === "in_progress") Icon = LoaderCircle;
  else if (status === "failed") Icon = X;
  else if (status === "skipped") Icon = Minus;
  return (
    <Icon
      className={cn("size-3.5", status === "in_progress" && "animate-spin")}
      aria-hidden="true"
    />
  );
}

export function StageTracker({
  stages,
  status,
  startedAt,
  durationMs,
  className,
}: StageTrackerProps) {
  const isRunning = status === "running";
  const now = useNow(isRunning, 1000);
  const elapsed = isRunning && startedAt ? Math.max(0, now - new Date(startedAt).getTime()) : 0;

  const provided = Array.isArray(stages) ? stages : [];
  const display: Stage[] = STAGE_DEFS.map((def) => {
    const found = provided.find((stage) => stage.id === def.id);
    return found ?? { ...def, status: "waiting" as const, detail: "" };
  });
  for (const extra of provided) {
    if (!STAGE_DEFS.some((def) => def.id === extra.id)) display.push(extra);
  }

  const completed = display.filter((stage) => stage.status === "completed").length;
  const total = display.length;

  let timing: string;
  if (isRunning) {
    timing = `Elapsed ${formatElapsedClock(elapsed)}`;
  } else if (status === "completed" && durationMs != null) {
    timing = `Completed in ${formatDuration(durationMs)}`;
  } else if (status === "failed" || status === "interrupted") {
    timing = "Stopped before completion";
  } else {
    timing = `${completed} of ${total} stages completed`;
  }

  return (
    <section
      aria-label="Research stages"
      className={cn("rounded-2xl border border-line bg-surface p-4 sm:p-5", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-xl bg-sage-soft text-sage-ink">
            <Waypoints className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow text-[0.6rem]">Research pass</p>
            <h2 className="font-serif text-[1.1rem] leading-tight font-medium text-ink-strong">
              Stage tracker
            </h2>
          </div>
        </div>
        <p className="text-[0.76rem] text-muted-foreground">
          {isRunning ? (
            <>
              <span className="mr-1.5 inline-block size-1.5 rounded-full bg-olive align-middle" aria-hidden="true" />
              Elapsed{" "}
              <span className="font-semibold text-ink-strong tabular-nums">
                {formatElapsedClock(elapsed)}
              </span>
            </>
          ) : (
            <span className={cn(status === "failed" || status === "interrupted" ? "text-red" : "text-ink-soft")}>
              {timing}
            </span>
          )}
        </p>
      </div>

      <ol className="mt-3.5 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
        {display.map((stage) => {
          const statusLabel = getStageStatusLabel(stage.status);
          return (
            <li
              key={stage.id}
              aria-label={`${stage.label}: ${statusLabel}`}
              className={cn(
                "flex min-w-0 flex-col rounded-xl border p-3 transition-colors",
                CARD_STYLES[stage.status]
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-full border",
                    CIRCLE_STYLES[stage.status]
                  )}
                >
                  <StageStatusIcon status={stage.status} />
                </span>
                <span
                  className={cn(
                    "text-right text-[0.66rem] font-semibold tracking-wide uppercase",
                    LABEL_STYLES[stage.status]
                  )}
                >
                  {statusLabel}
                </span>
              </div>
              <p
                className={cn(
                  "mt-2 text-[0.8rem] leading-snug font-semibold",
                  LABEL_STYLES[stage.status]
                )}
              >
                {stage.label}
              </p>
              <p className="mt-1 line-clamp-2 text-[0.7rem] leading-relaxed text-muted-foreground">
                {stage.detail?.trim() ? stage.detail : stage.description}
              </p>
            </li>
          );
        })}
      </ol>

      <p className="mt-3 text-[0.7rem] leading-relaxed text-muted-foreground">
        Stage states come from the backend research pass. Waiting, skipped and failed stages are
        shown as such — nothing is advanced on a timer.
      </p>
    </section>
  );
}
