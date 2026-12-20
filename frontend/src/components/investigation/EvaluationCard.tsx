import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Gauge,
  Scale,
  Sparkles,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  asText,
  getConfidenceMeta,
  getVerdictMeta,
  toStringList,
  truncate,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Evaluation } from "@/types";

interface EvaluationCardProps {
  evaluation: Evaluation;
  title?: string;
  index?: number;
  className?: string;
}

function BulletList({
  items,
  markerClass,
  emptyText,
}: {
  items: string[];
  markerClass: string;
  emptyText: string;
}) {
  if (!items.length) {
    return <p className="text-[0.8rem] leading-relaxed text-muted-foreground italic">{emptyText}</p>;
  }
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
          <span className={cn("mt-[0.45rem] size-1.5 shrink-0 rounded-full", markerClass)} aria-hidden="true" />
          <span className="min-w-0 break-words whitespace-pre-line">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function ListBlock({
  icon,
  title,
  tone,
  children,
}: {
  icon: ReactNode;
  title: string;
  tone: "green" | "amber" | "red" | "neutral";
  children: ReactNode;
}) {
  const tones = {
    green: "border-[#c8dccb] bg-green-soft/45",
    amber: "border-amber-line bg-amber-soft/50",
    red: "border-red-line bg-red-soft/45",
    neutral: "border-line-soft bg-surface-2/70",
  } as const;
  return (
    <section className={cn("rounded-xl border px-3.5 py-3", tones[tone])}>
      <h4 className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
        {icon}
        {title}
      </h4>
      {children}
    </section>
  );
}

export function EvaluationCard({ evaluation, title, index, className }: EvaluationCardProps) {
  const summary = asText(evaluation.summary);
  const strengths = toStringList(evaluation.strengths);
  const weaknesses = toStringList(evaluation.weaknesses);
  const contradictions = toStringList(evaluation.contradictory_evidence);
  const research = toStringList(evaluation.existing_research);
  const nextSteps = toStringList(evaluation.next_steps);
  const confidence = getConfidenceMeta(evaluation.confidence);
  const verdict = getVerdictMeta(evaluation.verdict);
  const rationale = asText(evaluation.confidence_rationale);
  const heading = asText(title) || asText(evaluation.title) || asText(evaluation.hypothesis);

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[#cfdcd2] bg-[#fbfdfb] p-4 shadow-[0_18px_38px_-34px_rgba(18,39,28,0.5)] sm:p-5",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-sage via-green to-sage"
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#c8dccb] bg-green-soft text-green">
            <Scale className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="eyebrow flex items-center gap-1.5 text-[0.62rem] text-sage-ink">
              Critical evaluation
              <span className="inline-flex items-center gap-1 rounded-full border border-[#c8dccb] bg-surface/70 px-1.5 py-0.5 text-[0.58rem] font-semibold tracking-[0.06em] text-sage-ink uppercase">
                <Sparkles className="size-2.5" aria-hidden="true" />
                AI critique
              </span>
            </p>
            <h3 className="mt-1 font-serif text-[1.12rem] leading-snug font-medium break-words text-ink-strong">
              {heading || (typeof index === "number" ? `Assessment of hypothesis ${index + 1}` : "Assessment")}
            </h3>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold",
              verdict.badgeClass
            )}
          >
            {verdict.label}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold",
              confidence.badgeClass
            )}
          >
            <span className="inline-flex items-end gap-0.5" aria-hidden="true">
              {[0, 1, 2].map((segment) => (
                <span
                  key={segment}
                  className={cn(
                    "w-1 rounded-[1px] bg-current",
                    segment === 0 ? "h-1.5" : segment === 1 ? "h-2" : "h-2.5",
                    segment >= confidence.segments && "opacity-25"
                  )}
                />
              ))}
            </span>
            {confidence.label}
          </span>
        </div>
      </div>

      <div className="mt-3.5 space-y-3">
        {summary ? (
          <p className="text-[0.9rem] leading-relaxed break-words whitespace-pre-line text-ink-strong">
            {summary}
          </p>
        ) : (
          <p className="text-[0.82rem] text-muted-foreground italic">
            The evaluator did not provide a summary.
          </p>
        )}

        {rationale && (
          <div className="flex items-start gap-2 rounded-xl border border-[#c8dccb]/80 bg-green-soft/35 px-3 py-2.5">
            <Gauge className="mt-0.5 size-3.5 shrink-0 text-sage-ink" aria-hidden="true" />
            <p className="text-[0.8rem] leading-relaxed break-words text-ink-soft">
              <span className="font-semibold text-ink-strong">Confidence rationale: </span>
              {rationale}
            </p>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <ListBlock
            tone="green"
            title="Strengths"
            icon={<CheckCircle2 className="size-3.5 text-green" aria-hidden="true" />}
          >
            <BulletList
              items={strengths}
              markerClass="bg-green"
              emptyText="No strengths were noted by the evaluator."
            />
          </ListBlock>

          <ListBlock
            tone="amber"
            title="Weaknesses"
            icon={<AlertTriangle className="size-3.5 text-amber" aria-hidden="true" />}
          >
            <BulletList
              items={weaknesses}
              markerClass="bg-olive"
              emptyText="No weaknesses were noted by the evaluator."
            />
          </ListBlock>

          <ListBlock
            tone="red"
            title="Contradictory evidence"
            icon={<AlertTriangle className="size-3.5 text-red" aria-hidden="true" />}
          >
            <BulletList
              items={contradictions}
              markerClass="bg-red"
              emptyText="None noted by the evaluator."
            />
          </ListBlock>

          <ListBlock
            tone="neutral"
            title="Related research"
            icon={<BookOpen className="size-3.5 text-ink-soft" aria-hidden="true" />}
          >
            {research.length ? (
              <ul className="space-y-1.5">
                {research.map((item, i) => (
                  <li key={i} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
                    <FileText className="mt-0.5 size-3.5 shrink-0 text-sage-ink" aria-hidden="true" />
                    <span className="min-w-0 break-words whitespace-pre-line">{truncate(item, 400)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[0.8rem] leading-relaxed text-muted-foreground italic">
                No related research was noted by the evaluator.
              </p>
            )}
          </ListBlock>
        </div>

        <ListBlock
          tone="neutral"
          title="Suggested next steps"
          icon={<ArrowRight className="size-3.5 text-olive-strong" aria-hidden="true" />}
        >
          {nextSteps.length ? (
            <ol className="space-y-1.5">
              {nextSteps.map((step, i) => (
                <li key={i} className="flex gap-2.5 text-[0.82rem] leading-relaxed text-ink-soft">
                  <span className="mt-px inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-[#e2d2ab] bg-olive-soft text-[0.65rem] font-semibold text-olive-strong">
                    {i + 1}
                  </span>
                  <span className="min-w-0 break-words whitespace-pre-line">{step}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[0.8rem] leading-relaxed text-muted-foreground italic">
              No next steps were suggested by the evaluator.
            </p>
          )}
        </ListBlock>
      </div>

      <p className="mt-4 border-t border-[#dbe6dd] pt-3 text-[0.7rem] leading-relaxed text-muted-foreground">
        Qualitative AI assessment — not peer review and not scientific proof. Read alongside the
        hypothesis and verify against primary sources.
      </p>
    </article>
  );
}
