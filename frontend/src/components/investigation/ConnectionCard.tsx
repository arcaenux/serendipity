import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  FileText,
  FlaskConical,
  Lightbulb,
  Scale,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type { ReactNode } from "react";
import { EvaluationCard } from "@/components/investigation/EvaluationCard";
import { Button } from "@/components/ui/button";
import { asText, toStringList, truncate } from "@/lib/format";
import { useWorkspace } from "@/lib/hooks";
import { isDiscoverySaved, toggleSaveDiscovery } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Connection, Evaluation } from "@/types";

const ACCENT_BARS = [
  "from-sage via-sage to-sage-soft",
  "from-olive via-olive to-amber-soft",
  "from-clay via-clay to-clay-soft",
  "from-[#5e7c6c] via-sage to-sage-soft",
];

interface ConnectionCardProps {
  investigationId: string;
  index: number;
  connection: Connection;
  evaluation?: Evaluation | null;
  className?: string;
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-1.5 text-[0.62rem]">{children}</p>;
}

function MissingLine({ children }: { children: ReactNode }) {
  return <p className="text-[0.8rem] leading-relaxed text-muted-foreground italic">{children}</p>;
}

export function ConnectionCard({
  investigationId,
  index,
  connection,
  evaluation,
  className,
}: ConnectionCardProps) {
  useWorkspace();
  const saved = isDiscoverySaved(investigationId, index);

  const title = asText(connection.title) || `Proposed connection ${index + 1}`;
  const hypothesis = asText(connection.hypothesis);
  const explanation = asText(connection.explanation);
  const disciplines = toStringList(connection.disciplines);
  const evidence = toStringList(connection.supporting_evidence);
  const whyInteresting = asText(connection.why_interesting);
  const limitations = toStringList(connection.limitations);
  const howToTest = asText(connection.how_to_test);
  const accent = ACCENT_BARS[index % ACCENT_BARS.length];

  const handleSave = () => {
    const result = toggleSaveDiscovery(investigationId, index);
    if (!result) {
      toast.error("This discovery could not be saved", {
        description: "It may no longer exist in your local history.",
      });
      return;
    }
    if (result.saved) {
      toast.success("Saved to Saved Discoveries", { description: truncate(title, 72) });
    } else {
      toast.message("Removed from Saved Discoveries", { description: truncate(title, 72) });
    }
  };

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-[0_20px_42px_-40px_rgba(18,39,28,0.55)] sm:p-5",
        className
      )}
    >
      <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", accent)} />

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-xl border border-[#e2d2ab] bg-olive-soft px-1.5 font-serif text-[0.85rem] font-semibold text-olive-strong tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0">
            <p className="eyebrow flex flex-wrap items-center gap-1.5 text-[0.62rem]">
              Hypothesis {String(index + 1).padStart(2, "0")}
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-line bg-amber-soft px-1.5 py-0.5 text-[0.58rem] font-semibold tracking-[0.06em] text-[#6f4f18] uppercase">
                <Sparkles className="size-2.5" aria-hidden="true" />
                AI-generated · not proof
              </span>
            </p>
            <h3 className="mt-1.5 font-serif text-[1.3rem] leading-snug font-medium break-words text-ink-strong">
              {title}
            </h3>
          </div>
        </div>

        <Button
          type="button"
          variant={saved ? "secondary" : "outline"}
          size="sm"
          onClick={handleSave}
          aria-pressed={saved}
          className="shrink-0"
        >
          {saved ? (
            <BookmarkCheck className="size-3.5 text-olive-strong" aria-hidden="true" />
          ) : (
            <Bookmark className="size-3.5" aria-hidden="true" />
          )}
          {saved ? "Saved discovery" : "Save discovery"}
        </Button>
      </header>

      <div className="mt-4 space-y-4">
        <section>
          <SectionLabel>The hypothesis</SectionLabel>
          {hypothesis ? (
            <p className="rounded-xl border border-line-soft border-l-2 border-l-olive bg-surface-2/70 px-3.5 py-3 text-[0.92rem] leading-relaxed font-medium break-words whitespace-pre-line text-ink-strong">
              {hypothesis}
            </p>
          ) : (
            <MissingLine>The model did not return a hypothesis statement.</MissingLine>
          )}
        </section>

        <section>
          <SectionLabel>Explanation</SectionLabel>
          {explanation ? (
            <p className="prose-ai text-[0.86rem]">{explanation}</p>
          ) : (
            <MissingLine>No explanation was provided by the model.</MissingLine>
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
            <MissingLine>The model did not label any disciplines.</MissingLine>
          )}
        </section>

        <section className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line-soft bg-surface-2/60 px-3.5 py-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <FileText className="size-3.5 text-sage-ink" aria-hidden="true" />
              Supporting evidence
            </h4>
            {evidence.length ? (
              <ul className="space-y-1.5">
                {evidence.map((item, i) => (
                  <li key={i} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
                    <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-sage" aria-hidden="true" />
                    <span className="min-w-0 break-words whitespace-pre-line">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <MissingLine>No supporting evidence was listed.</MissingLine>
            )}
          </div>

          <div className="rounded-xl border border-red-line/70 bg-amber-soft/45 px-3.5 py-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <AlertTriangle className="size-3.5 text-amber" aria-hidden="true" />
              Limitations
            </h4>
            {limitations.length ? (
              <ul className="space-y-1.5">
                {limitations.map((item, i) => (
                  <li key={i} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
                    <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-amber" aria-hidden="true" />
                    <span className="min-w-0 break-words whitespace-pre-line">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <MissingLine>The model did not list limitations.</MissingLine>
            )}
          </div>
        </section>

        <section className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[#e2d2ab] bg-olive-soft/45 px-3.5 py-3">
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <Lightbulb className="size-3.5 text-olive-strong" aria-hidden="true" />
              Why it&apos;s interesting
            </h4>
            {whyInteresting ? (
              <p className="text-[0.84rem] leading-relaxed break-words whitespace-pre-line text-ink-soft">
                {whyInteresting}
              </p>
            ) : (
              <MissingLine>The model did not say why this might matter.</MissingLine>
            )}
          </div>

          <div className="rounded-xl border border-line-soft bg-surface-2/60 px-3.5 py-3">
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink-strong">
              <FlaskConical className="size-3.5 text-clay" aria-hidden="true" />
              How to test it
            </h4>
            {howToTest ? (
              <p className="text-[0.84rem] leading-relaxed break-words whitespace-pre-line text-ink-soft">
                {howToTest}
              </p>
            ) : (
              <MissingLine>No testing approach was suggested by the model.</MissingLine>
            )}
          </div>
        </section>
      </div>

      {evaluation ? (
        <EvaluationCard evaluation={evaluation} title={title} index={index} className="mt-5" />
      ) : (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface-2/60 px-3.5 py-3 text-[0.8rem] leading-relaxed text-ink-soft">
          <Scale className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>
            <span className="font-medium text-ink-strong">Not evaluated yet.</span> No critical
            assessment is attached to this hypothesis. The evaluation stage may still be running,
            skipped, or unavailable for this pass.
          </span>
        </div>
      )}
    </article>
  );
}
