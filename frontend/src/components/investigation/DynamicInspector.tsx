import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Compass,
  ExternalLink,
  GitBranch,
  Maximize2,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  asText,
  formatNumber,
  getConfidenceMeta,
  getStageStatusLabel,
  getVerdictMeta,
  pairEvaluations,
  paperAuthors,
  sourceLinks,
  toStringList,
  truncate,
} from "@/lib/format";
import { useWorkspace } from "@/lib/hooks";
import { paperKey, togglePaper, toggleSaveDiscovery } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Investigation } from "@/types";
import type { SelectedNode } from "./PipelineCanvas";

interface DynamicInspectorProps {
  investigation: Investigation;
  selected: SelectedNode;
  onClose: () => void;
  onOpenReader: () => void;
}

function SectionBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[4px] border border-line bg-[#f7f7f7] p-3">
      <p className="mb-1.5 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        {title}
      </p>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-ink-soft">
      {items.map((item, idx) => (
        <li key={idx} className="flex items-start gap-2">
          <span className="mt-1.5 size-1 shrink-0 bg-[#1e2124]" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function DynamicInspector({
  investigation,
  selected,
  onClose,
  onOpenReader,
}: DynamicInspectorProps) {
  const state = useWorkspace();
  const paired = useMemo(() => pairEvaluations(investigation), [investigation]);

  let headerIcon = Compass;
  let headerTitle = "ENTITY // QUERY";

  if (selected.kind === "paper") {
    headerIcon = BookOpen;
    headerTitle = `ENTITY // DOC_${String(selected.index + 1).padStart(2, "0")}`;
  } else if (selected.kind === "hypothesis") {
    headerIcon = GitBranch;
    headerTitle = `ENTITY // HYP_${String(selected.index + 1).padStart(2, "0")}`;
  } else if (selected.kind === "evaluation") {
    headerIcon = ShieldCheck;
    headerTitle = "ENTITY // CRITIC_AUDIT";
  } else if (selected.kind === "stage") {
    headerIcon = Sparkles;
    headerTitle = "ENTITY // AGENT_STAGE";
  }

  const HeaderIcon = headerIcon;

  return (
    <aside
      aria-label="Entity inspector"
      className="flex h-full w-full flex-col border-l border-line bg-surface lg:w-[390px] lg:shrink-0"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line bg-[#f7f7f7] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <HeaderIcon className="size-3.5 shrink-0 text-[#2b5945]" aria-hidden="true" />
          <span className="truncate font-mono text-[11px] font-semibold tracking-wider text-ink-strong uppercase">
            {headerTitle}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onOpenReader}
            title="Open Full Dossier"
            className="text-muted-foreground hover:text-ink-strong"
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close inspector"
            className="text-muted-foreground hover:text-ink-strong"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="pretty-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
        {selected.kind === "question" && (
          <>
            <SectionBlock title="RESEARCH_QUESTION">
              <p className="text-[13.5px] leading-relaxed font-medium text-ink-strong">
                {investigation.question}
              </p>
            </SectionBlock>
            <SectionBlock title="PARAMETERS">
              <dl className="grid grid-cols-2 gap-3 font-mono text-xs">
                <div>
                  <dt className="text-[10px] text-muted-foreground uppercase">MAX_WORKS</dt>
                  <dd className="mt-0.5 font-semibold text-ink-strong">{investigation.limit}</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-muted-foreground uppercase">RETRIEVED</dt>
                  <dd className="mt-0.5 font-semibold text-ink-strong">
                    {investigation.research?.length ?? 0}
                  </dd>
                </div>
              </dl>
            </SectionBlock>
          </>
        )}

        {selected.kind === "stage" && (() => {
          const stage = investigation.stages?.find((s) => s.id === selected.stageId);
          if (!stage) return null;
          return (
            <>
              <SectionBlock title="STAGE">
                <p className="text-sm font-semibold text-ink-strong">{stage.label}</p>
                {stage.description && (
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{stage.description}</p>
                )}
              </SectionBlock>
              <SectionBlock title="TELEMETRY">
                <p className="font-mono text-xs font-semibold text-ink-strong uppercase">
                  {getStageStatusLabel(stage.status)}
                </p>
                {stage.detail && <p className="mt-1 text-xs text-ink-soft">{stage.detail}</p>}
              </SectionBlock>
            </>
          );
        })()}

        {selected.kind === "paper" && (() => {
          const paper = investigation.research?.[selected.index];
          if (!paper) return null;
          const title = asText(paper.title) || "Untitled work";
          const authors = paperAuthors(paper);
          const links = sourceLinks(paper);
          const key = paperKey(paper);
          const saved = state.papers.some((item) => (item.key || paperKey(item)) === key);

          return (
            <>
              <div>
                <h3 className="text-[14.5px] leading-snug font-semibold text-ink-strong">
                  {title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {authors || "Authors not listed"}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                  {paper.year && (
                    <span className="rounded-[3px] border border-line bg-[#f7f7f7] px-1.5 py-0.5 text-ink-soft">
                      YEAR:{paper.year}
                    </span>
                  )}
                  <span className="rounded-[3px] border border-line bg-[#f7f7f7] px-1.5 py-0.5 text-ink-soft">
                    CITATIONS:{formatNumber(paper.citations)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={saved ? "secondary" : "outline"}
                  className="h-7 rounded-[3px] font-mono text-[11px]"
                  onClick={() => {
                    const res = togglePaper(paper, investigation.question);
                    toast.success(res.saved ? "Saved to Corpus" : "Removed from Corpus", {
                      description: truncate(title, 60),
                    });
                  }}
                >
                  {saved ? (
                    <BookmarkCheck className="size-3.5 text-green" aria-hidden="true" />
                  ) : (
                    <Bookmark className="size-3.5" aria-hidden="true" />
                  )}
                  {saved ? "SAVED" : "SAVE_CORPUS"}
                </Button>
                {links.map((link) => (
                  <Button
                    key={link.href}
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-[3px] font-mono text-[11px]"
                  >
                    <a href={link.href} target="_blank" rel="noreferrer">
                      {link.label}
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  </Button>
                ))}
              </div>

              <SectionBlock title="ABSTRACT">
                <p className="text-[12.5px] leading-relaxed text-ink-soft">
                  {asText(paper.abstract) || "No abstract returned by OpenAlex for this work."}
                </p>
              </SectionBlock>
            </>
          );
        })()}

        {selected.kind === "hypothesis" && (() => {
          const conn = investigation.discoveries?.connections?.[selected.index];
          if (!conn) return null;
          const title = asText(conn.title) || asText(conn.hypothesis) || "Hypothesis";
          const disciplines = toStringList(conn.disciplines);
          const evidence = toStringList(conn.supporting_evidence);
          const saved = state.saved.some(
            (s) => s.investigationId === investigation.id && s.index === selected.index
          );

          return (
            <>
              <div>
                <h3 className="text-[14.5px] leading-snug font-semibold text-ink-strong">
                  {title}
                </h3>
                {disciplines.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {disciplines.map((d) => (
                      <span
                        key={d}
                        className="rounded-[3px] border border-line bg-[#edf3f0] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#2b5945]"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="sm"
                variant={saved ? "secondary" : "outline"}
                className="h-7 rounded-[3px] font-mono text-[11px]"
                onClick={() => {
                  const res = toggleSaveDiscovery(investigation.id, selected.index);
                  if (res) toast.success(res.saved ? "Lead saved" : "Lead removed");
                }}
              >
                {saved ? (
                  <BookmarkCheck className="size-3.5 text-green" aria-hidden="true" />
                ) : (
                  <Bookmark className="size-3.5" aria-hidden="true" />
                )}
                {saved ? "SAVED_LEAD" : "SAVE_LEAD"}
              </Button>

              {asText(conn.explanation) && (
                <SectionBlock title="MECHANISM_AND_EXPLANATION">
                  <p className="text-[12.5px] leading-relaxed text-ink-soft">
                    {asText(conn.explanation)}
                  </p>
                </SectionBlock>
              )}

              {evidence.length > 0 && (
                <SectionBlock title="SUPPORTING_EVIDENCE">
                  <BulletList items={evidence} />
                </SectionBlock>
              )}

              {asText(conn.how_to_test) && (
                <SectionBlock title="TESTABLE_PREDICTION">
                  <p className="text-[12.5px] leading-relaxed text-ink-soft">
                    {asText(conn.how_to_test)}
                  </p>
                </SectionBlock>
              )}
            </>
          );
        })()}

        {selected.kind === "evaluation" && (() => {
          const item = paired[selected.index];
          const ev = item?.evaluation;
          if (!ev) return null;
          const verdict = getVerdictMeta(ev.verdict);
          const conf = getConfidenceMeta(ev.confidence);
          const strengths = toStringList(ev.strengths);
          const weaknesses = toStringList(ev.weaknesses);
          const nextSteps = toStringList(ev.next_steps);

          return (
            <>
              <div>
                <div className="mb-2 flex flex-wrap gap-1.5 font-mono">
                  <span
                    className={cn(
                      "rounded-[3px] border px-2 py-0.5 text-[10.5px] font-semibold uppercase",
                      verdict.badgeClass
                    )}
                  >
                    {verdict.label}
                  </span>
                  <span
                    className={cn(
                      "rounded-[3px] border px-2 py-0.5 text-[10.5px] font-semibold uppercase",
                      conf.badgeClass
                    )}
                  >
                    {conf.label}
                  </span>
                </div>
                <h3 className="text-[14.5px] leading-snug font-semibold text-ink-strong">
                  {item.title}
                </h3>
              </div>

              {asText(ev.summary) && (
                <SectionBlock title="AUDIT_SUMMARY">
                  <p className="text-[12.5px] leading-relaxed text-ink-soft">
                    {asText(ev.summary)}
                  </p>
                </SectionBlock>
              )}

              {strengths.length > 0 && (
                <SectionBlock title="STRENGTHS">
                  <BulletList items={strengths} />
                </SectionBlock>
              )}

              {weaknesses.length > 0 && (
                <SectionBlock title="WEAKNESSES_AND_GAPS">
                  <BulletList items={weaknesses} />
                </SectionBlock>
              )}

              {nextSteps.length > 0 && (
                <SectionBlock title="NEXT_STEPS">
                  <BulletList items={nextSteps} />
                </SectionBlock>
              )}
            </>
          );
        })()}
      </div>

      <div className="border-t border-line p-3">
        <Button
          type="button"
          className="h-8 w-full rounded-[4px] bg-[#1e2124] font-mono text-[11px] font-semibold tracking-wider text-white uppercase hover:bg-[#111315]"
          onClick={onOpenReader}
        >
          Open Full Intelligence Dossier
        </Button>
      </div>
    </aside>
  );
}
