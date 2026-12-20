import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Plus,
  PlayCircle,
  RotateCcw,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusPill } from "@/components/common/StatusPill";
import { EmptyState, MetricTile } from "@/components/common/Tips";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatDate,
  formatDuration,
  formatRelative,
  truncate,
} from "@/lib/format";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";
import { abortInvestigation, rerunInvestigation } from "@/lib/runner";
import { deleteInvestigation } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Investigation, StageStatus } from "@/types";

type StatusFilter = "all" | "running" | "completed" | "attention";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "running", label: "In progress" },
  { key: "completed", label: "Completed" },
  { key: "attention", label: "Needs attention" },
];

const STAGE_BAR: Record<StageStatus, string> = {
  completed: "bg-green",
  in_progress: "bg-olive",
  failed: "bg-red",
  skipped: "bg-muted-2/70",
  waiting: "bg-line-strong/60",
};

function matchesFilter(investigation: Investigation, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "attention") {
    return investigation.status === "failed" || investigation.status === "interrupted";
  }
  return investigation.status === filter;
}

export default function InvestigationsPage() {
  useDocumentTitle("My Investigations");
  const state = useWorkspace();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [pendingDelete, setPendingDelete] = useState<Investigation | null>(null);

  const counts = useMemo(
    () => ({
      all: state.investigations.length,
      running: state.investigations.filter((item) => item.status === "running").length,
      completed: state.investigations.filter((item) => item.status === "completed").length,
      attention: state.investigations.filter(
        (item) => item.status === "failed" || item.status === "interrupted"
      ).length,
    }),
    [state.investigations]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.investigations.filter((item) => {
      if (!matchesFilter(item, filter)) return false;
      if (!needle) return true;
      return item.question.toLowerCase().includes(needle);
    });
  }, [state.investigations, filter, query]);

  const handleStop = (investigation: Investigation) => {
    if (!abortInvestigation(investigation.id)) {
      toast.message("Nothing to stop", {
        description: "This investigation is no longer streaming in this tab.",
      });
    }
  };

  const handleRerun = (investigation: Investigation) => {
    rerunInvestigation(investigation);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    const savedFromIt = state.saved.filter((item) => item.investigationId === target.id).length;
    deleteInvestigation(target.id);
    setPendingDelete(null);
    toast.success("Investigation deleted", {
      description: savedFromIt
        ? `${savedFromIt} saved discover${savedFromIt === 1 ? "y" : "ies"} copied from it stay in Saved Discoveries.`
        : "It was removed from this browser's local history.",
    });
  };

  const hasAny = state.investigations.length > 0;

  return (
    <div className="page-container view-enter">
      <PageHeader
        eyebrow="Workspace"
        title="My Investigations"
        description="Every research pass started in this browser, newest first. Runs keep streaming while you move between pages; history is stored on this device only."
        actions={
          <Button asChild>
            <Link to="/discover">
              <Plus className="size-4" aria-hidden="true" />
              New investigation
            </Link>
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <MetricTile icon={FlaskConical} label="Total passes" value={counts.all} hint="On this device" />
        <MetricTile
          icon={PlayCircle}
          tone="olive"
          label="In progress"
          value={counts.running}
          hint={counts.running ? "Streaming live" : "None running"}
        />
        <MetricTile
          icon={CheckCircle2}
          tone="sage"
          label="Completed"
          value={counts.completed}
          hint="Finished passes"
        />
        <MetricTile
          icon={AlertTriangle}
          tone="clay"
          label="Needs attention"
          value={counts.attention}
          hint="Failed or stopped"
        />
      </div>

      {hasAny ? (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Label htmlFor="investigation-search" className="sr-only">
              Search investigations
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="investigation-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search questions…"
              className="h-10 rounded-xl border-line bg-surface pl-9 text-sm text-ink-strong focus-visible:border-olive/70 focus-visible:ring-olive/20"
            />
          </div>

          <div
            role="group"
            aria-label="Filter investigations by status"
            className="flex flex-wrap gap-1.5"
          >
            {FILTERS.map((item) => {
              const active = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(item.key)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[0.76rem] font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                    active
                      ? "border-ink bg-ink text-[#fbf8f0]"
                      : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink-strong"
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[0.66rem] font-semibold tabular-nums",
                      active ? "bg-white/12 text-[#fbf8f0]" : "bg-surface-3 text-muted-foreground"
                    )}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {!hasAny ? (
        <EmptyState
          icon={FlaskConical}
          title="No investigations yet"
          description="Start with a question in Discover. Serendipity will retrieve real literature from OpenAlex, propose hypotheses, and ask a critic to test them — and this page will keep the pass on this device."
          action={
            <Button asChild>
              <Link to="/discover">Start your first investigation</Link>
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No investigations match these filters"
          description="Try a different search phrase or status filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <ul className="density-space space-y-3">
          {filtered.map((investigation) => {
            const works = investigation.research?.length ?? 0;
            const hypotheses = investigation.discoveries?.connections?.length ?? 0;
            const evaluations = investigation.evaluation?.evaluations?.length ?? 0;
            const stages = investigation.stages ?? [];
            const completed = stages.filter((stage) => stage.status === "completed").length;
            const failed = stages.filter((stage) => stage.status === "failed").length;
            const skipped = stages.filter((stage) => stage.status === "skipped").length;
            const total = stages.length || 5;
            const running = investigation.status === "running";

            return (
              <li key={investigation.id}>
                <article className="group rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={investigation.status} />
                      <span
                        className="text-[0.74rem] text-muted-foreground"
                        title={formatDate(investigation.createdAt, { time: true })}
                      >
                        {formatRelative(investigation.createdAt) || "Date not recorded"}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {running && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleStop(investigation)}
                          className="border-red-line text-red hover:bg-red-soft"
                        >
                          <Square className="size-3.5" aria-hidden="true" />
                          Stop
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRerun(investigation)}
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        {running ? "Run again" : "Run again"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setPendingDelete(investigation)}
                        aria-label={`Delete investigation: ${truncate(investigation.question, 50)}`}
                        title="Delete investigation"
                        className="text-muted-foreground hover:bg-red-soft hover:text-red"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <Link
                    to={`/investigation/${investigation.id}`}
                    className="mt-2.5 block rounded-lg focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <h3 className="font-serif text-[1.2rem] leading-snug font-medium break-words text-ink-strong transition-colors group-hover:text-olive-strong">
                      {investigation.question}
                    </h3>
                  </Link>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[0.76rem] text-muted-foreground">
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

                  {(investigation.warnings.length > 0 || investigation.error) && (
                    <p className="mt-2 line-clamp-2 text-[0.76rem] leading-relaxed text-[#7d5719]">
                      {investigation.error || investigation.warnings[0]}
                    </p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <div
                        className="flex h-1.5 w-full max-w-[220px] gap-1"
                        role="img"
                        aria-label={`${completed} of ${total} stages completed${failed ? `, ${failed} failed` : ""}${skipped ? `, ${skipped} skipped` : ""}`}
                      >
                        {stages.length === 0 ? (
                          <span className="h-full flex-1 rounded-full bg-line-strong/60" />
                        ) : (
                          stages.map((stage) => (
                            <span
                              key={stage.id}
                              className={cn("h-full flex-1 rounded-full", STAGE_BAR[stage.status])}
                              title={`${stage.label}: ${stage.status.replace("_", " ")}`}
                            />
                          ))
                        )}
                      </div>
                      <span className="shrink-0 text-[0.7rem] text-muted-foreground">
                        {completed}/{total} stages
                      </span>
                    </div>

                    <Button asChild variant="ghost" size="sm" className="text-ink-strong">
                      <Link to={`/investigation/${investigation.id}`}>
                        Open workspace
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {!hasAny ? null : (
        <p className="mt-6 border-t border-line-soft pt-4 text-[0.74rem] leading-relaxed text-muted-foreground">
          Local to this browser · the {state.investigations.length} most recent investigations are
          kept (capped at 30). There is no server-side account or sync.
        </p>
      )}

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <DialogContent className="border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-ink-strong">
              Delete this investigation?
            </DialogTitle>
            <DialogDescription className="leading-relaxed text-ink-soft">
              <span className="mt-1 block font-medium break-words text-ink-strong">
                &ldquo;{pendingDelete ? truncate(pendingDelete.question, 140) : ""}&rdquo;
              </span>
              This removes its stages, retrieved literature, hypotheses and evaluation from this
              browser. Saved discoveries and saved papers copied from it are kept separately. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Keep investigation
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              <Trash2 className="size-4" aria-hidden="true" />
              Delete investigation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
