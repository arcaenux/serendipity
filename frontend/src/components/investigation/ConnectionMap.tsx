import type { ReactNode } from "react";
import { Notice } from "@/components/common/Notice";
import {
  asText,
  getConfidenceMeta,
  getVerdictMeta,
  pairEvaluations,
  toStringList,
  truncate,
} from "@/lib/format";
import type { Connection, Investigation, Paper } from "@/types";

/* -------------------------------------------------------------------------- */
/*  Explicit evidence matching                                                */
/* -------------------------------------------------------------------------- */

export interface EvidenceLink {
  hypothesisIndex: number;
  paperIndex: number;
  evidenceIndex: number;
  matchedBy: "title" | "doi";
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeDoi(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, "")
    .replace(/[.,;]+$/, "");
}

/**
 * Creates paper → hypothesis edges ONLY when a supporting-evidence sentence
 * explicitly contains the retrieved work's title or DOI. No embeddings,
 * keyword guesses or inferred links are used.
 */
export function findExplicitEvidenceLinks(
  connections: Connection[],
  papers: Paper[]
): EvidenceLink[] {
  const links: EvidenceLink[] = [];
  const seen = new Set<string>();

  connections.forEach((connection, hypothesisIndex) => {
    const evidence = toStringList(connection?.supporting_evidence);
    evidence.forEach((item, evidenceIndex) => {
      const evidenceText = normalizeText(item);
      const evidenceDoi = normalizeDoi(item);
      if (!evidenceText && !evidenceDoi) return;

      papers.forEach((paper, paperIndex) => {
        const titleNorm = normalizeText(asText(paper?.title));
        const doiNorm = normalizeDoi(asText(paper?.doi));
        let matchedBy: EvidenceLink["matchedBy"] | null = null;

        if (titleNorm.length >= 18 && evidenceText.includes(titleNorm)) {
          matchedBy = "title";
        } else if (doiNorm.length >= 6 && evidenceDoi.includes(doiNorm)) {
          matchedBy = "doi";
        }

        if (!matchedBy) return;
        const key = `${hypothesisIndex}:${paperIndex}`;
        if (seen.has(key)) return;
        seen.add(key);
        links.push({ hypothesisIndex, paperIndex, evidenceIndex, matchedBy });
      });
    });
  });

  return links;
}

/* -------------------------------------------------------------------------- */
/*  Graph rendering                                                           */
/* -------------------------------------------------------------------------- */

const VIEW_W = 820;
const TOP = 48;
const PAPER = { x: 10, w: 236, h: 38, pitch: 50 };
const HYP = { x: 300, w: 232, h: 50, pitch: 66 };
const EVAL = { x: 586, w: 224, h: 48, pitch: 64 };

const COLORS = {
  paperFill: "#eef3ea",
  paperStroke: "#c8d9c4",
  paperDot: "#7f9b7e",
  hypFill: "#faf4e6",
  hypStroke: "#e2d2ab",
  hypDot: "#a8873f",
  evalFill: "#edf5ef",
  evalStroke: "#c3dac9",
  evalDot: "#3f7a58",
  title: "#12271c",
  meta: "#5d6b61",
  label: "#6f7166",
  explicitEdge: "#a8873f",
  pairedEdge: "#3f7a58",
} as const;

function curve(x1: number, y1: number, x2: number, y2: number): string {
  const bend = Math.max(28, (x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
}

function Node({
  x,
  y,
  w,
  h,
  fill,
  stroke,
  dot,
  dotX,
  dotY,
  title,
  meta,
  placeholder = false,
  titleChars,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  dot?: string;
  dotX?: number;
  dotY?: number;
  title: string;
  meta?: string;
  placeholder?: boolean;
  titleChars: number;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        fill={placeholder ? "#f6f2e9" : fill}
        stroke={placeholder ? "#d3c8b4" : stroke}
        strokeDasharray={placeholder ? "4 4" : undefined}
      />
      {dot && dotX != null && dotY != null && (
        <circle cx={dotX} cy={dotY} r={3} fill={dot} />
      )}
      <text
        x={x + 12}
        y={y + (h > 42 ? 20 : 16)}
        fill={placeholder ? COLORS.label : COLORS.title}
        fontSize={11.2}
        fontWeight={placeholder ? 500 : 600}
        fontStyle={placeholder ? "italic" : undefined}
      >
        {truncate(title, titleChars)}
      </text>
      {meta && (
        <text
          x={x + 12}
          y={y + (h > 42 ? 35 : 29)}
          fill={COLORS.meta}
          fontSize={9.5}
        >
          {meta}
        </text>
      )}
    </g>
  );
}

function ColumnHeader({ x, children }: { x: number; children: ReactNode }) {
  return (
    <text
      x={x}
      y={22}
      fill={COLORS.label}
      fontSize={9}
      fontWeight={700}
      letterSpacing="1.1"
    >
      {children}
    </text>
  );
}

function LegendSwatch({ className }: { className: string }) {
  return <span className={`inline-block size-2.5 rounded-[3px] ${className}`} aria-hidden="true" />;
}

export function ConnectionMap({ investigation }: { investigation: Investigation }) {
  const papers = Array.isArray(investigation.research) ? investigation.research : [];
  const connections = Array.isArray(investigation.discoveries?.connections)
    ? investigation.discoveries!.connections
    : [];
  const paired = pairEvaluations(investigation);
  const evalItems = paired.filter((item) => item.evaluation);
  const links = findExplicitEvidenceLinks(connections, papers);

  const evalLinks = evalItems
    .map((item, evalIndex) => ({
      evalIndex,
      hypothesisIndex: !item.extra && item.connection ? item.index : null,
    }))
    .filter(
      (entry): entry is { evalIndex: number; hypothesisIndex: number } =>
        entry.hypothesisIndex !== null && entry.hypothesisIndex < connections.length
    );

  const rowBottom = (count: number, pitch: number, h: number) =>
    count > 0 ? TOP + (count - 1) * pitch + h : 0;
  const contentBottom = Math.max(
    rowBottom(papers.length, PAPER.pitch, PAPER.h),
    rowBottom(connections.length, HYP.pitch, HYP.h),
    rowBottom(evalItems.length, EVAL.pitch, EVAL.h),
    TOP + 70
  );
  const height = contentBottom + 20;

  const paperY = (i: number) => TOP + i * PAPER.pitch;
  const hypY = (i: number) => TOP + i * HYP.pitch;
  const evalY = (i: number) => TOP + i * EVAL.pitch;

  return (
    <div>
      <div className="pretty-scroll overflow-x-auto rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className="min-w-[700px]">
          <svg
            viewBox={`0 0 ${VIEW_W} ${height}`}
            role="img"
            aria-labelledby="connection-map-title connection-map-desc"
            className="h-auto w-full"
          >
            <title id="connection-map-title">Connection map for this investigation</title>
            <desc id="connection-map-desc">
              {`${papers.length} retrieved works, ${connections.length} AI-generated hypotheses and ${evalItems.length} critical evaluations. Solid lines appear only when evidence text names a retrieved work; dashed lines pair evaluations with hypotheses.`}
            </desc>

            <ColumnHeader x={PAPER.x}>WORKS · OPENALEX ({papers.length})</ColumnHeader>
            <ColumnHeader x={HYP.x}>HYPOTHESES · AI ({connections.length})</ColumnHeader>
            <ColumnHeader x={EVAL.x}>CRITIQUES · AI ({evalItems.length})</ColumnHeader>

            {/* Edges are drawn underneath the nodes. */}
            {links.map((link) => (
              <path
                className="connection-edge"
                key={`explicit-${link.hypothesisIndex}-${link.paperIndex}`}
                d={curve(
                  PAPER.x + PAPER.w,
                  paperY(link.paperIndex) + PAPER.h / 2,
                  HYP.x,
                  hypY(link.hypothesisIndex) + HYP.h / 2
                )}
                fill="none"
                stroke={COLORS.explicitEdge}
                strokeWidth={1.7}
                strokeOpacity={0.85}
              />
            ))}
            {evalLinks.map((link) => (
              <path
                className="connection-edge"
                key={`eval-${link.evalIndex}`}
                d={curve(
                  HYP.x + HYP.w,
                  hypY(link.hypothesisIndex) + HYP.h / 2,
                  EVAL.x,
                  evalY(link.evalIndex) + EVAL.h / 2
                )}
                fill="none"
                stroke={COLORS.pairedEdge}
                strokeWidth={1.4}
                strokeDasharray="4 4"
                strokeOpacity={0.8}
              />
            ))}

            {/* Literature */}
            {papers.length === 0 ? (
              <Node
                x={PAPER.x}
                y={TOP}
                w={PAPER.w}
                h={PAPER.h}
                fill={COLORS.paperFill}
                stroke={COLORS.paperStroke}
                title="No works retrieved"
                placeholder
                titleChars={40}
              />
            ) : (
              papers.map((paper, index) => (
                <Node
                  key={`paper-${index}`}
                  x={PAPER.x}
                  y={paperY(index)}
                  w={PAPER.w}
                  h={PAPER.h}
                  fill={COLORS.paperFill}
                  stroke={COLORS.paperStroke}
                  dot={COLORS.paperDot}
                  dotX={PAPER.x + PAPER.w - 14}
                  dotY={paperY(index) + 14}
                  title={asText(paper.title) || "Untitled work"}
                  meta={`${paper.year ?? "Year not listed"} · ${Number.isFinite(paper.citations) ? `${paper.citations} citations` : "citations not listed"}`}
                  titleChars={36}
                />
              ))
            )}

            {/* Hypotheses */}
            {connections.length === 0 ? (
              <Node
                x={HYP.x}
                y={TOP}
                w={HYP.w}
                h={HYP.h}
                fill={COLORS.hypFill}
                stroke={COLORS.hypStroke}
                title="No hypotheses generated"
                placeholder
                titleChars={36}
              />
            ) : (
              connections.map((connection, index) => {
                const evidenceCount = toStringList(connection.supporting_evidence).length;
                return (
                  <Node
                    key={`hyp-${index}`}
                    x={HYP.x}
                    y={hypY(index)}
                    w={HYP.w}
                    h={HYP.h}
                    fill={COLORS.hypFill}
                    stroke={COLORS.hypStroke}
                    dot={COLORS.hypDot}
                    dotX={HYP.x + HYP.w - 14}
                    dotY={hypY(index) + 15}
                    title={asText(connection.title) || `Proposed connection ${index + 1}`}
                    meta={`${evidenceCount} evidence ${evidenceCount === 1 ? "point" : "points"} listed`}
                    titleChars={48}
                  />
                );
              })
            )}

            {/* Evaluations */}
            {evalItems.length === 0 ? (
              <Node
                x={EVAL.x}
                y={TOP}
                w={EVAL.w}
                h={EVAL.h}
                fill={COLORS.evalFill}
                stroke={COLORS.evalStroke}
                title="No evaluations returned"
                placeholder
                titleChars={34}
              />
            ) : (
              evalItems.map((item, index) => {
                const verdict = getVerdictMeta(item.evaluation?.verdict);
                const confidence = getConfidenceMeta(item.evaluation?.confidence);
                return (
                  <Node
                    key={`eval-${index}`}
                    x={EVAL.x}
                    y={evalY(index)}
                    w={EVAL.w}
                    h={EVAL.h}
                    fill={COLORS.evalFill}
                    stroke={COLORS.evalStroke}
                    dot={COLORS.evalDot}
                    dotX={EVAL.x + EVAL.w - 14}
                    dotY={evalY(index) + 14}
                    title={asText(item.title) || `Evaluation ${index + 1}`}
                    meta={`${verdict.label} · ${confidence.label}`}
                    titleChars={31}
                  />
                );
              })
            )}
          </svg>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.75rem] text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <LegendSwatch className="bg-[#eef3ea] ring-1 ring-[#c8d9c4]" />
          OpenAlex works
        </span>
        <span className="inline-flex items-center gap-1.5">
          <LegendSwatch className="bg-[#faf4e6] ring-1 ring-[#e2d2ab]" />
          AI hypotheses
        </span>
        <span className="inline-flex items-center gap-1.5">
          <LegendSwatch className="bg-[#edf5ef] ring-1 ring-[#c3dac9]" />
          AI critiques
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-6 rounded bg-olive" aria-hidden="true" />
          Evidence names a work
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-6 rounded border-t-2 border-dashed border-green"
            aria-hidden="true"
          />
          Paired critique
        </span>
      </div>

      <p className="mt-2.5 text-[0.75rem] leading-relaxed text-muted-foreground">
        Edges are deliberately conservative. A solid line appears only when a hypothesis&apos;s
        supporting-evidence text explicitly contains a retrieved work&apos;s title (18+ characters)
        or DOI. Dashed lines show evaluations paired with their hypothesis by the backend. Nothing
        is inferred from keywords or similarity.
      </p>

      {links.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <p className="eyebrow mb-2.5 text-[0.62rem]">Explicit evidence mentions ({links.length})</p>
          <ul className="space-y-2">
            {links.map((link) => {
              const paper = papers[link.paperIndex];
              return (
                <li
                  key={`${link.hypothesisIndex}-${link.paperIndex}`}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[0.8rem] leading-relaxed"
                >
                  <span className="rounded-full border border-[#e2d2ab] bg-olive-soft px-2 py-0.5 text-[0.68rem] font-semibold text-olive-strong">
                    Hypothesis {link.hypothesisIndex + 1}
                  </span>
                  <span className="text-muted-foreground">cites</span>
                  <span className="font-medium break-words text-ink-strong">
                    {truncate(asText(paper?.title) || "Untitled work", 90)}
                  </span>
                  <span className="text-[0.7rem] text-muted-foreground">
                    ({link.matchedBy === "doi" ? "DOI" : "title"} match in evidence point{" "}
                    {link.evidenceIndex + 1})
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : papers.length > 0 && connections.length > 0 ? (
        <Notice tone="neutral" className="mt-4" title="No explicit evidence links found">
          None of the hypotheses&apos; supporting-evidence text names a retrieved work by title or
          DOI, so no literature → hypothesis lines are drawn. Both sets of nodes come from the same
          research pass, but their specific relationships are not claimed here.
        </Notice>
      ) : null}
    </div>
  );
}
