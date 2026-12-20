import {
  AlertTriangle,
  ArrowUpRight,
  ExternalLink,
  FileText,
  FlaskConical,
  Lightbulb,
  Scale,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CopyButton } from "@/components/common/CopyButton";
import { EvaluationCard } from "@/components/investigation/EvaluationCard";
import { Button } from "@/components/ui/button";
import {
  asText,
  formatDate,
  getConfidenceMeta,
  getVerdictMeta,
  toStringList,
  truncate,
} from "@/lib/format";
import type { SavedDiscovery } from "@/types";

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-1.5 text-[0.62rem]">{children}</p>;
}

function MissingLine({ children }: { children: ReactNode }) {
  return <p className="text-[0.8rem] leading-relaxed text-muted-foreground italic">{children}</p>;
}

/** Plain-text rendering used by the copy button. */
export function savedDiscoveryText(entry: SavedDiscovery): string {
  const connection = entry.connection;
  const lines: string[] = [];
  lines.push("SERENDIPITY — SAVED DISCOVERY");
  lines.push(`Saved: ${formatDate(entry.savedAt, { time: true }) || "date not recorded"}`);
  lines.push(`From question: ${entry.question}`);
  lines.push("");

  lines.push(asText(connection.title) || "Untitled connection");
  lines.push("AI-generated hypothesis — not proof.");
  lines.push("");
  lines.push(`Hypothesis: ${asText(connection.hypothesis) || "not provided"}`);
  lines.push(`Explanation: ${asText(connection.explanation) || "not provided"}`);

  const disciplines = toStringList(connection.disciplines);
  if (disciplines.length) lines.push(`Disciplines: ${disciplines.join(", ")}`);

  const evidence = toStringList(connection.supporting_evidence);
  if (evidence.length) {
    lines.push("Supporting evidence:");
    for (const item of evidence) lines.push(`- ${item}`);
  }

  if (asText(connection.why_interesting)) {
    lines.push(`Why it's interesting: ${asText(connection.why_interesting)}`);
  }

  const limitations = toStringList(connection.limitations);
  if (limitations.length) {
    lines.push("Limitations:");
    for (const item of limitations) lines.push(`- ${item}`);
  }

  if (asText(connection.how_to_test)) {
    lines.push(`How to test it: ${asText(connection.how_to_test)}`);
  }

  lines.push("");
  if (entry.evaluation) {
    const verdict = getVerdictMeta(entry.evaluation.verdict);
    const confidence = getConfidenceMeta(entry.evaluation.confidence);
    lines.push(`CRITICAL EVALUATION (AI qualitative judgement): ${verdict.label} · ${confidence.label}`);
    if (asText(entry.evaluation.summary)) lines.push(asText(entry.evaluation.summary));
    const strengths = toStringList(entry.evaluation.strengths);
    if (strengths.length) {
      lines.push("Strengths:");
      for (const item of strengths) lines.push(`- ${item}`);
    }
    const weaknesses = toStringList(entry.evaluation.weaknesses);
    if (weaknesses.length) {
      lines.push("Weaknesses:");
      for (const item of weaknesses) lines.push(`- ${item}`);
    }
    const nextSteps = toStringList(entry.evaluation.next_steps);
    if (nextSteps.length) {
      lines.push("Next steps:");
      for (const item of nextSteps) lines.push(`- ${item}`);
    }
  } else {
    lines.push("CRITICAL EVALUATION: none saved with this snapshot.");
  }

  lines.push("");
  lines.push("Not scientific proof. Verify against primary sources.");
  return lines.join("\n");
}

interface SavedDiscoveryCardProps {
  entry: SavedDiscovery;
  sourceExists: boolean;
  onRemove: (id: string) => void;
}

export function SavedDiscoveryCard({ entry, sourceExists, onRemove }: SavedDiscoveryCardProps) {
  const connection = entry.connection;
  const title = asText(connection.title) || "Untitled connection";
  const hypothesis = asText(connection.hypothesis);
  const explanation = asText(connection.explanation);
  const disciplines = toStringList(connection.disciplines);
  const evidence = toStringList(connection.supporting_evidence);
  const limitations = toStringList(connection.limitations);
  const whyInteresting = asText(connection.why_interesting);
  const howToTest = asText(connection.how_to_test);

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)] sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-[280px]">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="eyebrow text-[0.62rem]">
              Saved {formatDate(entry.savedAt) || "date unknown"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-line bg-amber-soft px-2 py-0.5 text-[0.58rem] font-semibold tracking-[0.06em] text-[#6f4f18] uppercase">
              <Sparkles className="size-2.5" aria-hidden="true" />
              AI-generated · not proof
            </span>
          </div>
          <h2 className="font-serif text-[1.3rem] leading-snug font-medium break-words text-ink-strong">
            {title}
          </h2>
          <p className="mt-1.5 text-[0.78rem] leading-relaxed text-ink-soft">
            <span className="font-medium text-ink-strong">Question:</span>{" "}
            {truncate(entry.question, 180)}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {sourceExists ? (
            <Button asChild variant="ghost" size="sm" className="text-ink-soft">
              <Link to={`/investigation/${entry.investigationId}?tab=discoveries`}>
                Source pass
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[0.72rem] text-muted-foreground">
              <ExternalLink className="size-3" aria-hidden="true" />
              Source pass deleted
            </span>
          )}
          <CopyButton
            text={savedDiscoveryText(entry)}
            label="Copy"
            copiedLabel="Copied"
            size="sm"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRemove(entry.id)}
            aria-label={`Remove saved discovery: ${truncate(title, 50)}`}
            className="border-red-line text-red hover:bg-red-soft"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Remove
          </Button>
        </div>
      </header>

      <div className="mt-4 space-y-4">
        <section>
          <SectionLabel>The hypothesis</SectionLabel>
          {hypothesis ? (
            <p className="rounded-xl border border-line-soft border-l-2 border-l-olive bg-surface-2/70 px-3.5 py-3 text-[0.9rem] leading-relaxed font-medium break-words whitespace-pre-line text-ink-strong">
              {hypothesis}
            </p>
          ) : (
            <MissingLine>No hypothesis statement was saved.</MissingLine>
          )}
        </section>

        <section>
          <SectionLabel>Explanation</SectionLabel>
          {explanation ? (
            <p className="prose-ai text-[0.85rem]">{explanation}</p>
          ) : (
            <MissingLine>No explanation was provided.</MissingLine>
          )}
        </section>

        <section>
          <SectionLabel>Disciplines in play</SectionLabel>
          {disciplines.length ? (
            <div className="flex flex-wrap gap-1.5">
              {disciplines.map((discipline) => (
                <span
                  key={discipline}
                  className="rounded-full border border-[#c8dccb] bg-sage-soft/70 px-2.5 py-1 text-[0.72rem] font-medium text-sage-ink"
                >
                  {discipline}
                </span>
              ))}
            </div>
          ) : (
            <MissingLine>No disciplines were labelled.</MissingLine>
          )}
        </section>

        <section className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line-soft bg-surface-2/60 px-3.5 py-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <FileText className="size-3.5 text-sage-ink" aria-hidden="true" />
              Supporting evidence
            </h3>
            {evidence.length ? (
              <ul className="space-y-1.5">
                {evidence.map((item, index) => (
                  <li key={index} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
                    <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-sage" aria-hidden="true" />
                    <span className="min-w-0 break-words whitespace-pre-line">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <MissingLine>No supporting evidence was saved.</MissingLine>
            )}
          </div>

          <div className="rounded-xl border border-red-line/70 bg-amber-soft/45 px-3.5 py-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <AlertTriangle className="size-3.5 text-amber" aria-hidden="true" />
              Limitations
            </h3>
            {limitations.length ? (
              <ul className="space-y-1.5">
                {limitations.map((item, index) => (
                  <li key={index} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
                    <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-amber" aria-hidden="true" />
                    <span className="min-w-0 break-words whitespace-pre-line">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <MissingLine>No limitations were saved.</MissingLine>
            )}
          </div>
        </section>

        <section className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[#e2d2ab] bg-olive-soft/45 px-3.5 py-3">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <Lightbulb className="size-3.5 text-olive-strong" aria-hidden="true" />
              Why it&apos;s interesting
            </h3>
            {whyInteresting ? (
              <p className="text-[0.84rem] leading-relaxed break-words whitespace-pre-line text-ink-soft">
                {whyInteresting}
              </p>
            ) : (
              <MissingLine>No reason was recorded in this snapshot.</MissingLine>
            )}
          </div>

          <div className="rounded-xl border border-line-soft bg-surface-2/60 px-3.5 py-3">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <FlaskConical className="size-3.5 text-clay" aria-hidden="true" />
              How to test it
            </h3>
            {howToTest ? (
              <p className="text-[0.84rem] leading-relaxed break-words whitespace-pre-line text-ink-soft">
                {howToTest}
              </p>
            ) : (
              <MissingLine>No testing approach was saved.</MissingLine>
            )}
          </div>
        </section>
      </div>

      {entry.evaluation ? (
        <EvaluationCard
          evaluation={entry.evaluation}
          title={title}
          index={entry.index}
          className="mt-5"
        />
      ) : (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface-2/60 px-3.5 py-3 text-[0.8rem] leading-relaxed text-ink-soft">
          <Scale className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>
            <span className="font-medium text-ink-strong">No critical evaluation saved.</span> This
            snapshot was saved without an AI critique, so treat the hypothesis as entirely
            unassessed.
          </span>
        </div>
      )}
    </article>
  );
}
