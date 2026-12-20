import {
  ArrowLeft,
  BookOpenText,
  Download,
  ExternalLink,
  FileQuestion,
  GitBranch,
  Network,
  RotateCcw,
  Square,
  Table2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CopyButton } from "@/components/common/CopyButton";
import { Notice } from "@/components/common/Notice";
import { StatusPill } from "@/components/common/StatusPill";
import { EmptyState } from "@/components/common/Tips";
import { ConnectionMap } from "@/components/investigation/ConnectionMap";
import { DynamicInspector } from "@/components/investigation/DynamicInspector";
import {
  PipelineCanvas,
  type SelectedNode,
} from "@/components/investigation/PipelineCanvas";
import { ResearchReader } from "@/components/investigation/ResearchReader";
import { Button } from "@/components/ui/button";
import { downloadTextFile } from "@/lib/download";
import {
  asText,
  formatDuration,
  formatNumber,
  paperAuthors,
  plainTextSummary,
  sourceLinks,
  truncate,
} from "@/lib/format";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";
import { abortInvestigation, rerunInvestigation } from "@/lib/runner";
import { cn } from "@/lib/utils";
import type { Investigation } from "@/types";

type ViewMode = "pipeline" | "dossier" | "corpus" | "ontology";

function exportSummary(investigation: Investigation) {
  const summary = plainTextSummary(investigation);
  const safeName = investigation.question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const ok = downloadTextFile(
    `serendipity-${safeName || "dossier"}.txt`,
    summary,
    "text/plain;charset=utf-8"
  );
  if (ok) toast.success("Brief exported");
  else toast.error("Export failed");
}

export default function InvestigationPage() {
  const { id } = useParams<{ id: string }>();
  const state = useWorkspace();
  const investigation = id ? state.investigations.find((item) => item.id === id) ?? null : null;

  const [mode, setMode] = useState<ViewMode>("pipeline");
  const [selected, setSelected] = useState<SelectedNode | null>({ kind: "question" });

  useEffect(() => {
    setSelected({ kind: "question" });
    setMode("pipeline");
  }, [id]);

  useDocumentTitle(
    investigation ? truncate(investigation.question, 46) : "Dossier not found"
  );

  if (!investigation) {
    return (
      <div className="page-container view-enter">
        <EmptyState
          icon={FileQuestion}
          title="Dossier not found"
          description="This dossier is not stored in this browser."
          action={
            <Button asChild>
              <Link to="/discover">New Briefing</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const running = investigation.status === "running";
  const summary = plainTextSummary(investigation);
  const warnings = investigation.warnings ?? [];
  const papers = investigation.research ?? [];
  const completedStages = (investigation.stages ?? []).filter(
    (s) => s.status === "completed"
  ).length;
  const totalStages = (investigation.stages ?? []).length || 5;

  const handleStop = () => {
    if (!abortInvestigation(investigation.id)) {
      toast.message("Pipeline is no longer streaming in this tab.");
    }
  };

  return (
    <div className="flex h-[calc(100vh-48px)] flex-col overflow-hidden bg-canvas-grid view-enter">
      {/* Operational Header + Tabs */}
      <div className="shrink-0 border-b border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/investigations"
              aria-label="Back to dossiers"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-[4px] border border-line text-muted-foreground hover:border-[#1e2124] hover:text-ink-strong"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
            <h1 className="min-w-0 truncate text-sm font-semibold text-ink-strong sm:text-[15px]">
              {investigation.question}
            </h1>
            <StatusPill status={investigation.status} size="sm" />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <span className="mr-1 hidden font-mono text-[11px] text-muted-foreground sm:inline">
              STAGES:{completedStages}/{totalStages}
              {investigation.durationMs != null &&
                ` · ${formatDuration(investigation.durationMs)}`}
            </span>

            {running ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStop}
                className="h-7 rounded-[4px] border-red-line font-mono text-[11px] text-red hover:bg-red-soft"
              >
                <Square className="size-3" aria-hidden="true" />
                STOP
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 rounded-[4px] font-mono text-[11px]"
                onClick={() => rerunInvestigation(investigation)}
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                RE-RUN
              </Button>
            )}

            <CopyButton text={summary} label="COPY" copiedLabel="COPIED" />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 rounded-[4px] font-mono text-[11px]"
              onClick={() => exportSummary(investigation)}
            >
              <Download className="size-3" aria-hidden="true" />
              EXPORT
            </Button>
          </div>
        </div>

        {/* Palantir Sharp Tab Strip */}
        <div
          role="tablist"
          aria-label="Dossier views"
          className="flex items-center gap-1 border-t border-line-soft px-4"
        >
          {(
            [
              { id: "pipeline", label: "01 PIPELINE", icon: GitBranch },
              { id: "dossier", label: "02 DOSSIER", icon: BookOpenText },
              { id: "corpus", label: `03 CORPUS (${papers.length})`, icon: Table2 },
              { id: "ontology", label: "04 ONTOLOGY", icon: Network },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 border-b-2 px-3 py-2 font-mono text-[11px] font-semibold tracking-wide transition-colors",
                  active
                    ? "border-[#1e2124] text-ink-strong"
                    : "border-transparent text-muted-foreground hover:text-ink-strong"
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {(investigation.status === "failed" ||
          investigation.status === "interrupted" ||
          warnings.length > 0) && (
          <div className="border-t border-line-soft px-4 py-2">
            {investigation.status === "failed" && (
              <Notice tone="error" title="Pipeline failed">
                {investigation.error || "The research service reported an error."}
              </Notice>
            )}
            {investigation.status === "interrupted" && (
              <Notice tone="warning" title="Pipeline stopped">
                {investigation.error || "Stopped before finishing."}
              </Notice>
            )}
            {warnings.length > 0 && investigation.status === "completed" && (
              <Notice tone="warning" title={`${warnings.length} caveat(s)`}>
                {warnings[0]}
              </Notice>
            )}
          </div>
        )}
      </div>

      {/* Main Workbench + Right Entity Inspector */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {mode === "pipeline" && (
            <PipelineCanvas
              investigation={investigation}
              selected={selected}
              onSelect={(node) => setSelected(node)}
              onOpenReader={() => setMode("dossier")}
            />
          )}

          {mode === "dossier" && <ResearchReader investigation={investigation} />}

          {mode === "corpus" && (
            <div className="pretty-scroll h-full overflow-y-auto p-4 sm:p-6">
              <div className="mx-auto max-w-[1180px] overflow-x-auto rounded-[4px] border border-line bg-surface">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-[#f7f7f7] font-mono text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
                      <th className="px-3.5 py-2.5">#</th>
                      <th className="px-3.5 py-2.5">Title</th>
                      <th className="px-3.5 py-2.5">Authors</th>
                      <th className="px-3.5 py-2.5 text-right">Year</th>
                      <th className="px-3.5 py-2.5 text-right">Citations</th>
                      <th className="px-3.5 py-2.5 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {papers.map((paper, idx) => {
                      const links = sourceLinks(paper);
                      const isRowSelected =
                        selected?.kind === "paper" && selected.index === idx;
                      return (
                        <tr
                          key={idx}
                          onClick={() => setSelected({ kind: "paper", index: idx })}
                          className={cn(
                            "cursor-pointer transition-colors hover:bg-[#f7f7f7]",
                            isRowSelected && "bg-[#edf3f0]/60"
                          )}
                        >
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground">
                            {String(idx + 1).padStart(2, "0")}
                          </td>
                          <td className="max-w-[420px] px-3.5 py-2.5 font-medium text-ink-strong">
                            {asText(paper.title) || "Untitled work"}
                          </td>
                          <td className="max-w-[220px] truncate px-3.5 py-2.5 text-ink-soft">
                            {paperAuthors(paper) || "Unknown"}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-soft">
                            {paper.year ?? "—"}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-soft tabular-nums">
                            {formatNumber(paper.citations)}
                          </td>
                          <td
                            className="px-3.5 py-2.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {links[0] && (
                              <a
                                href={links[0].href}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[#2b5945] hover:underline"
                              >
                                {links[0].label}
                                <ExternalLink className="size-2.5" aria-hidden="true" />
                              </a>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {mode === "ontology" && (
            <div className="pretty-scroll h-full overflow-y-auto p-4 sm:p-6">
              <div className="mx-auto max-w-[1040px]">
                <ConnectionMap investigation={investigation} />
              </div>
            </div>
          )}
        </div>

        {/* Entity Inspector */}
        {(mode === "pipeline" || mode === "corpus") && selected && (
          <DynamicInspector
            investigation={investigation}
            selected={selected}
            onClose={() => setSelected(null)}
            onOpenReader={() => setMode("dossier")}
          />
        )}
      </div>
    </div>
  );
}
