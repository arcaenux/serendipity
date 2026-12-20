import {
  ArrowRight,
  CalendarDays,
  Compass,
  History as HistoryIcon,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusPill } from "@/components/common/StatusPill";
import { EmptyState } from "@/components/common/Tips";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatDuration, formatRelative } from "@/lib/format";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";
import { abortInvestigation } from "@/lib/runner";
import { clearInvestigations, HISTORY_LIMIT } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Investigation, StageStatus } from "@/types";

interface DayGroup {
  key: string;
  label: string;
  items: Investigation[];
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function timeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Time not recorded";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const BAR_CLASS: Record<StageStatus, string> = {
  completed: "bg-green",
  in_progress: "bg-olive",
  failed: "bg-red",
  skipped: "bg-muted-2/70",
  waiting: "bg-line-strong/60",
};

export default function HistoryPage() {
  useDocumentTitle("Investigation History");
  const state = useWorkspace();
  const [confirmClear, setConfirmClear] = useState(false);

  const groups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, DayGroup>();
    for (const investigation of state.investigations) {
      const key = dayKey(investigation.createdAt);
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          label: formatDate(investigation.createdAt) || "Date not recorded",
          items: [],
        };
        map.set(key, group);
      }
      group.items.push(investigation);
    }
    return [...map.values()];
  }, [state.investigations]);

  const runningCount = state.investigations.filter((item) => item.status === "running").length;
  const total = state.investigations.length;

  const handleClear = () => {
    const count = total;
    const running = state.investigations.filter((item) => item.status === "running");
    running.forEach((item) => {
      abortInvestigation(item.id);
    });
    clearInvestigations();
    setConfirmClear(false);
    toast.success("Investigation history cleared", {
      description:
        `${count} investigation${count === 1 ? "" : "s"} removed from this browser` +
        (running.length
          ? ` (${running.length} in-progress pass${running.length === 1 ? "" : "es"} stopped).`
          : ". ") +
        " Saved discoveries and saved papers were kept.",
    });
  };

  return (
    <div className="page-container view-enter">
      <PageHeader
        eyebrow="Tools"
        title="Investigation History"
        description="A dated timeline of every research pass stored in this browser, newest first. Runs keep streaming while you move between pages; the timeline is kept on this device only and capped to stay bounded."
        actions={
          total > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmClear(true)}
              className="border-red-line text-red hover:bg-red-soft"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Clear history
            </Button>
          ) : undefined
        }
      />

      {total === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No investigation history yet"
          description="Every question you submit in Discover is logged here with its date, stages and outcome. Nothing is shown until a research pass has actually been started in this browser."
          action={
            <>
              <Button asChild>
                <Link to="/discover">
                  <Compass className="size-4" aria-hidden="true" />
                  Start an investigation
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/investigations">Open My Investigations</Link>
              </Button>
            </>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-line bg-surface px-4 py-3 text-[0.78rem] text-ink-soft">
            <span>
              <span className="font-semibold text-ink-strong tabular-nums">{total}</span> logged{" "}
              {total === 1 ? "pass" : "passes"} across{" "}
              <span className="font-semibold text-ink-strong tabular-nums">{groups.length}</span>{" "}
              {groups.length === 1 ? "day" : "days"}
            </span>
            {runningCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2d2ab] bg-olive-soft px-2.5 py-0.5 text-[0.72rem] font-medium text-olive-strong">
                <span className="pulse-dot inline-block size-1.5 rounded-full bg-olive" aria-hidden="true" />
                {runningCount} in progress now
              </span>
            )}
            <span className="text-muted-foreground">
              Most recent {HISTORY_LIMIT} passes are kept on this device.
            </span>
          </div>

          <div className="space-y-7">
            {groups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <div className="mb-2.5 flex items-center gap-2.5">
                  <span className="inline-flex size-7 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                  </span>
                  <h2 className="font-serif text-[1.08rem] font-medium text-ink-strong">
                    {group.label}
                  </h2>
                  <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[0.68rem] font-medium text-muted-foreground tabular-nums">
                    {group.items.length} {group.items.length === 1 ? "pass" : "passes"}
                  </span>
                </div>

                <ol className="ml-[13px] space-y-3 border-l border-line pl-5 sm:ml-[15px] sm:pl-6">
                  {group.items.map((investigation) => {
                    const works = investigation.research?.length ?? 0;
                    const hypotheses = investigation.discoveries?.connections?.length ?? 0;
                    const evaluations = investigation.evaluation?.evaluations?.length ?? 0;
                    const stages = investigation.stages ?? [];
                    const completed = stages.filter((stage) => stage.status === "completed").length;
                    const totalStages = stages.length || 5;
                    const running = investigation.status === "running";
                    const accent =
                      investigation.status === "completed"
                        ? "bg-green"
                        : investigation.status === "failed"
                          ? "bg-red"
                          : investigation.status === "running"
                            ? "bg-olive"
                            : "bg-muted-2";
                    const note = investigation.error || investigation.warnings?.[0] || "";

                    return (
                      <li key={investigation.id} className="relative">
                        <span
                          className={cn(
                            "absolute top-5 -left-[25px] size-2.5 rounded-full ring-4 ring-background sm:-left-[29px]",
                            accent,
                            running && "pulse-dot"
                          )}
                          aria-hidden="true"
                        />
                        <Link
                          to={`/investigation/${investigation.id}`}
                          className="group block rounded-2xl border border-line bg-surface p-4 shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)] transition-colors hover:border-line-strong focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none sm:p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.74rem] text-muted-foreground">
                              <span className="font-semibold text-ink-soft tabular-nums">
                                {timeLabel(investigation.createdAt)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span title={formatDate(investigation.createdAt, { time: true })}>
                                {formatRelative(investigation.createdAt) || "date not recorded"}
                              </span>
                            </div>
                            <StatusPill status={investigation.status} />
                          </div>

                          <h3 className="mt-2 font-serif text-[1.14rem] leading-snug font-medium break-words text-ink-strong transition-colors group-hover:text-olive-strong">
                            {investigation.question}
                          </h3>

                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] text-muted-foreground">
                            <span>
                              {works} {works === 1 ? "work" : "works"} retrieved
                            </span>
                            <span>
                              {hypotheses} {hypotheses === 1 ? "hypothesis" : "hypotheses"}
                            </span>
                            <span>
                              {evaluations} {evaluations === 1 ? "evaluation" : "evaluations"}
                            </span>
                            {investigation.durationMs != null && (
                              <span>Duration {formatDuration(investigation.durationMs)}</span>
                            )}
                          </div>

                          {note && (
                            <p className="mt-2 line-clamp-2 text-[0.77rem] leading-relaxed break-words text-[#7d5719]">
                              {note}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5">
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <div
                                className="flex h-1.5 w-full max-w-[180px] gap-1"
                                role="img"
                                aria-label={`${completed} of ${totalStages} stages completed`}
                              >
                                {stages.length === 0 ? (
                                  <span className="h-full flex-1 rounded-full bg-line-strong/60" />
                                ) : (
                                  stages.map((stage) => (
                                    <span
                                      key={stage.id}
                                      className={cn(
                                        "h-full flex-1 rounded-full",
                                        BAR_CLASS[stage.status]
                                      )}
                                    />
                                  ))
                                )}
                              </div>
                              <span className="shrink-0 text-[0.7rem] text-muted-foreground">
                                {completed}/{totalStages} stages
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[0.76rem] font-semibold text-ink-strong">
                              Open workspace
                              <ArrowRight
                                className="size-3.5 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>

          <p className="mt-8 border-t border-line-soft pt-4 text-[0.74rem] leading-relaxed text-muted-foreground">
            Timeline entries are local snapshots of passes started on this device. There is no
            server-side history or account sync; exporting from Settings keeps a portable backup.
          </p>
        </>
      )}

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-ink-strong">
              Clear investigation history?
            </DialogTitle>
            <DialogDescription className="leading-relaxed text-ink-soft">
              This removes all {total} investigation{total === 1 ? "" : "s"} and their retrieved
              literature, hypotheses and evaluations from this browser
              {runningCount > 0 ? `, and stops ${runningCount} pass${runningCount === 1 ? "" : "es"} still in progress` : ""}.
              Saved discoveries and saved papers copied from them are kept. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Keep history
            </Button>
            <Button variant="destructive" onClick={handleClear}>
              <Trash2 className="size-4" aria-hidden="true" />
              Clear investigation history
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
