import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Compass,
  FlaskConical,
  GitBranch,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  asText,
  formatNumber,
  getConfidenceMeta,
  getStageStatusLabel,
  getVerdictMeta,
  pairEvaluations,
  paperAuthors,
  toStringList,
  truncate,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Investigation, Stage, StageStatus } from "@/types";

export type SelectedNode =
  | { kind: "question" }
  | { kind: "stage"; stageId: string }
  | { kind: "paper"; index: number }
  | { kind: "hypothesis"; index: number }
  | { kind: "evaluation"; index: number };

interface PipelineCanvasProps {
  investigation: Investigation;
  selected: SelectedNode | null;
  onSelect: (node: SelectedNode) => void;
  onOpenReader: () => void;
}

function StageStatusReadout({ status }: { status: StageStatus }) {
  if (status === "in_progress") {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#2d72d2] uppercase">
        <Loader2 className="size-2.5 animate-spin" aria-hidden="true" />
        RUN
      </span>
    );
  }
  if (status === "completed") {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#2b5945] uppercase">
        <CheckCircle2 className="size-2.5" aria-hidden="true" />
        OK
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#cd4246] uppercase">
        <AlertCircle className="size-2.5" aria-hidden="true" />
        ERR
      </span>
    );
  }
  return (
    <span className="font-mono text-[10px] text-muted-foreground uppercase">
      {getStageStatusLabel(status)}
    </span>
  );
}

function NodeCard({
  indexCode,
  icon: Icon,
  label,
  title,
  selected,
  onClick,
  statusNode,
  meta,
  accentDotClass,
}: {
  indexCode?: string;
  icon: typeof Compass;
  label: string;
  title: string;
  selected?: boolean;
  onClick?: () => void;
  statusNode?: React.ReactNode;
  meta?: string[];
  accentDotClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group w-[236px] shrink-0 rounded-[4px] border bg-white text-left transition-colors outline-none",
        selected
          ? "border-[#1e2124] ring-1 ring-[#1e2124]"
          : "border-[#dfe3e8] hover:border-[#9aa2ac]"
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line-soft bg-[#f7f7f7] px-2.5 py-1.5">
        <span className="flex min-w-0 items-center gap-1.5 font-mono text-[10.5px] font-semibold text-ink-strong uppercase">
          {accentDotClass && (
            <span className={cn("size-1.5 shrink-0 rounded-full", accentDotClass)} />
          )}
          <Icon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
          {indexCode && <span className="text-[#2b5945]">{indexCode}</span>}
          <span className="truncate">{label}</span>
        </span>
        {statusNode}
      </div>

      <div className="px-3 py-2.5">
        <p className="line-clamp-2 text-[12.5px] leading-snug font-medium text-ink-strong">
          {title}
        </p>
        {meta && meta.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {meta.map((item, i) => (
              <span
                key={i}
                className="inline-flex max-w-full truncate rounded-[3px] border border-line-soft bg-[#f7f7f7] px-1.5 py-0.5 font-mono text-[10px] text-ink-soft"
              >
                {item}
              </span>
            ))}
          </div>
        )}
      </div>
    </button>
  );
}

function Connector({ label }: { label?: string }) {
  return (
    <div className="relative flex w-12 shrink-0 items-center justify-center self-center">
      <div className="h-px w-full bg-[#c5ccd4]" />
      <div className="absolute right-0 size-1.5 bg-[#1e2124]" />
      {label && (
        <span className="absolute -top-4 rounded-[2px] border border-line bg-white px-1.5 py-0.5 font-mono text-[9.5px] font-medium whitespace-nowrap text-muted-foreground uppercase">
          {label}
        </span>
      )}
    </div>
  );
}

function findStage(stages: Stage[], id: string): Stage {
  return (
    stages.find((s) => s.id === id) ?? {
      id,
      label: id,
      status: "waiting",
    }
  );
}

export function PipelineCanvas({
  investigation,
  selected,
  onSelect,
  onOpenReader,
}: PipelineCanvasProps) {
  const [zoom, setZoom] = useState(100);
  const stages = investigation.stages ?? [];
  const searchStage = findStage(stages, "literature");
  const synthStage = findStage(stages, "discoveries");
  const criticStage = findStage(stages, "evaluation");

  const papers = investigation.research ?? [];
  const connections = investigation.discoveries?.connections ?? [];
  const paired = useMemo(() => pairEvaluations(investigation), [investigation]);

  const visiblePapers = papers.slice(0, 4);
  const extraPapers = Math.max(0, papers.length - visiblePapers.length);

  const isSelected = (candidate: SelectedNode) => {
    if (!selected || selected.kind !== candidate.kind) return false;
    if (candidate.kind === "question") return true;
    if (candidate.kind === "stage" && selected.kind === "stage") {
      return candidate.stageId === selected.stageId;
    }
    if (
      (candidate.kind === "paper" && selected.kind === "paper") ||
      (candidate.kind === "hypothesis" && selected.kind === "hypothesis") ||
      (candidate.kind === "evaluation" && selected.kind === "evaluation")
    ) {
      return candidate.index === selected.index;
    }
    return false;
  };

  return (
    <div className="relative flex min-h-full w-full flex-col overflow-hidden">
      {/* Canvas Controls */}
      <div className="pointer-events-none absolute inset-x-4 top-3 z-10 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setZoom(100)}
          className="pointer-events-auto inline-flex h-7 items-center gap-1.5 rounded-[4px] border border-line bg-white px-2.5 font-mono text-[11px] font-medium text-ink-soft transition-colors hover:border-[#1e2124] hover:text-ink-strong"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          RESET
        </button>

        <div className="pointer-events-auto inline-flex h-7 items-center gap-1 rounded-[4px] border border-line bg-white px-1 font-mono text-[11px] font-medium text-ink-strong">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(60, z - 10))}
            aria-label="Zoom out"
            className="inline-flex size-5 items-center justify-center rounded-[2px] text-ink-soft hover:bg-[#f0f2f4] hover:text-ink-strong"
          >
            <Minus className="size-3" aria-hidden="true" />
          </button>
          <span className="min-w-[38px] text-center tabular-nums">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(130, z + 10))}
            aria-label="Zoom in"
            className="inline-flex size-5 items-center justify-center rounded-[2px] text-ink-soft hover:bg-[#f0f2f4] hover:text-ink-strong"
          >
            <Plus className="size-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="pretty-scroll flex min-h-full w-full flex-1 flex-col justify-center overflow-auto px-6 py-12 sm:px-10">
        <div
          className="mx-auto flex min-w-max origin-center items-center transition-transform duration-150"
          style={{ transform: `scale(${zoom / 100})` }}
        >
          {/* /0.1 QUERY */}
          <NodeCard
            indexCode="/0.1"
            icon={Compass}
            label="QUERY"
            title={truncate(investigation.question, 96)}
            selected={isSelected({ kind: "question" })}
            onClick={() => onSelect({ kind: "question" })}
            accentDotClass="bg-[#2b5945]"
            meta={[`LIMIT:${investigation.limit}`, "OPENALEX+LLM"]}
          />

          <Connector label="FETCH" />

          {/* /0.2 CORPUS */}
          <div className="flex items-center">
            <NodeCard
              indexCode="/0.2"
              icon={BookOpen}
              label="CORPUS"
              title={
                papers.length > 0
                  ? `${papers.length} OpenAlex work${papers.length === 1 ? "" : "s"} retrieved`
                  : searchStage.detail || "Querying OpenAlex"
              }
              statusNode={<StageStatusReadout status={searchStage.status} />}
              selected={isSelected({ kind: "stage", stageId: "literature" })}
              onClick={() => onSelect({ kind: "stage", stageId: "literature" })}
              meta={papers.length > 0 ? [`WORKS:${papers.length}`] : ["OPENALEX_API"]}
            />

            {visiblePapers.length > 0 && (
              <>
                <Connector label={`${papers.length}`} />
                <div className="relative flex flex-col gap-2 border-l border-[#c5ccd4] pl-4">
                  {visiblePapers.map((paper, idx) => {
                    const author = paperAuthors(paper).split(",")[0]?.trim() || "Unknown";
                    return (
                      <div key={idx} className="relative flex items-center">
                        <span aria-hidden="true" className="absolute -left-4 h-px w-4 bg-[#c5ccd4]" />
                        <NodeCard
                          icon={BookOpen}
                          label={`DOC_${String(idx + 1).padStart(2, "0")}`}
                          title={asText(paper.title) || "Untitled work"}
                          selected={isSelected({ kind: "paper", index: idx })}
                          onClick={() => onSelect({ kind: "paper", index: idx })}
                          meta={[
                            author,
                            paper.year ? String(paper.year) : "N/A",
                            `CIT:${formatNumber(paper.citations)}`,
                          ]}
                        />
                      </div>
                    );
                  })}
                  {extraPapers > 0 && (
                    <button
                      type="button"
                      onClick={onOpenReader}
                      className="relative flex items-center justify-center rounded-[4px] border border-dashed border-[#c5ccd4] bg-white px-3 py-1.5 font-mono text-[11px] font-medium text-ink-soft hover:border-[#1e2124] hover:text-ink-strong"
                    >
                      <span aria-hidden="true" className="absolute -left-4 h-px w-4 bg-[#c5ccd4]" />
                      + {extraPapers} MORE IN DOSSIER
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <Connector label="SYNTH" />

          {/* /0.3 SYNTHESIS */}
          <div className="flex items-center">
            <NodeCard
              indexCode="/0.3"
              icon={Sparkles}
              label="SYNTHESIS"
              title={
                connections.length > 0
                  ? `${connections.length} cross-disciplinary lead${connections.length === 1 ? "" : "s"}`
                  : synthStage.detail || "Synthesizing links"
              }
              statusNode={<StageStatusReadout status={synthStage.status} />}
              selected={isSelected({ kind: "stage", stageId: "discoveries" })}
              onClick={() => onSelect({ kind: "stage", stageId: "discoveries" })}
              meta={connections.length > 0 ? [`LEADS:${connections.length}`] : ["AGENT_SYNTH"]}
            />

            {connections.length > 0 && (
              <>
                <Connector label={`${connections.length}`} />
                <div className="relative flex flex-col gap-2 border-l border-[#c5ccd4] pl-4">
                  {connections.map((conn, idx) => {
                    const disciplines = toStringList(conn.disciplines).slice(0, 2);
                    return (
                      <div key={idx} className="relative flex items-center">
                        <span aria-hidden="true" className="absolute -left-4 h-px w-4 bg-[#c5ccd4]" />
                        <NodeCard
                          icon={GitBranch}
                          label={`HYP_${String(idx + 1).padStart(2, "0")}`}
                          title={
                            asText(conn.title) ||
                            asText(conn.hypothesis) ||
                            `Hypothesis ${idx + 1}`
                          }
                          selected={isSelected({ kind: "hypothesis", index: idx })}
                          onClick={() => onSelect({ kind: "hypothesis", index: idx })}
                          accentDotClass="bg-[#2b5945]"
                          meta={disciplines.length > 0 ? disciplines : ["CROSS_DOMAIN"]}
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <Connector label="AUDIT" />

          {/* /0.4 CRITIC */}
          <div className="flex items-center">
            <NodeCard
              indexCode="/0.4"
              icon={FlaskConical}
              label="CRITIC"
              title={
                paired.some((p) => p.evaluation)
                  ? `${paired.filter((p) => p.evaluation).length} hypothesis audit${paired.filter((p) => p.evaluation).length === 1 ? "" : "s"}`
                  : criticStage.detail || "Auditing claims"
              }
              statusNode={<StageStatusReadout status={criticStage.status} />}
              selected={isSelected({ kind: "stage", stageId: "evaluation" })}
              onClick={() => onSelect({ kind: "stage", stageId: "evaluation" })}
              meta={["ADVERSARIAL_AUDIT"]}
            />

            {paired.some((p) => p.evaluation) && (
              <>
                <Connector label="VERDICT" />
                <div className="relative flex flex-col gap-2 border-l border-[#c5ccd4] pl-4">
                  {paired.map((item, idx) => {
                    if (!item.evaluation) return null;
                    const verdict = getVerdictMeta(item.evaluation.verdict);
                    const conf = getConfidenceMeta(item.evaluation.confidence);
                    const isGood = verdict.key === "supported" || verdict.key === "promising";
                    return (
                      <div key={idx} className="relative flex items-center">
                        <span aria-hidden="true" className="absolute -left-4 h-px w-4 bg-[#c5ccd4]" />
                        <NodeCard
                          icon={ShieldCheck}
                          label={verdict.label}
                          title={item.title}
                          selected={isSelected({ kind: "evaluation", index: idx })}
                          onClick={() => onSelect({ kind: "evaluation", index: idx })}
                          accentDotClass={isGood ? "bg-[#238551]" : "bg-[#c87619]"}
                          meta={[conf.label]}
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
