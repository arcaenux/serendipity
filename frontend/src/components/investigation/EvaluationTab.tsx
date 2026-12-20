import { Scale, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Notice } from "@/components/common/Notice";
import { EmptyState, MetricTile } from "@/components/common/Tips";
import { EvaluationCard } from "@/components/investigation/EvaluationCard";
import { Button } from "@/components/ui/button";
import {
  asText,
  getConfidenceMeta,
  humanize,
  pairEvaluations,
} from "@/lib/format";
import type { Evaluation, Investigation } from "@/types";

interface EvaluationTabProps {
  investigation: Investigation;
}

function MissingEvaluationCard({
  title,
  index,
  running,
  completed,
}: {
  title: string;
  index: number;
  running: boolean;
  completed: boolean;
}) {
  return (
    <article className="rounded-2xl border border-dashed border-line-strong bg-surface-2/55 p-4 sm:p-5">
      <div className="flex items-start gap-2.5">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-muted-foreground">
          <Scale className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="eyebrow mb-1 flex items-center gap-1.5 text-[0.62rem]">
            Hypothesis {String(index + 1).padStart(2, "0")} · no critique
          </p>
          <h3 className="font-serif text-[1.08rem] leading-snug font-medium break-words text-ink-strong">
            {title}
          </h3>
          <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink-soft">
            {running
              ? "This hypothesis has not been assessed yet. The critical evaluation stage is still running — check back when it reports."
              : completed
                ? "The evaluator did not return a critique for this hypothesis. It remains unevaluated in this pass."
                : "No critique was returned for this hypothesis before the pass ended."}
          </p>
        </div>
      </div>
    </article>
  );
}

export function EvaluationTab({ investigation }: EvaluationTabProps) {
  const running = investigation.status === "running";
  const completed = investigation.status === "completed";
  const evaluationResult = investigation.evaluation;
  const connections = investigation.discoveries?.connections ?? [];
  const paired = pairEvaluations(investigation);
  const evaluated = paired.filter((item) => item.evaluation);
  const missing = paired.filter((item) => item.connection && !item.evaluation);

  if (!evaluated.length) {
    const reason =
      asText(evaluationResult?.reason) ||
      (connections.length === 0
        ? "There were no hypotheses for the critic to assess."
        : running
          ? "No critiques have arrived yet."
          : "The evaluator did not return any assessments for this pass.");
    const reportedStatus = asText(evaluationResult?.status);

    if (running) {
      return (
        <EmptyState
          icon={Scale}
          title={connections.length ? "Critical evaluation in progress" : "Waiting for hypotheses"}
          description={
            connections.length
              ? `${connections.length} ${connections.length === 1 ? "hypothesis is" : "hypotheses are"} being assessed. Assessments appear here as soon as the evaluation stage reports — none are simulated.`
              : "The critic can only evaluate hypotheses after they are generated. This view will update when the evaluation stage reports."
          }
        />
      );
    }

    return (
      <EmptyState
        icon={Scale}
        title="No critical evaluation available"
        description={
          <>
            {reason}
            {reportedStatus && reportedStatus !== "completed" ? (
              <span className="mt-2 block text-[0.76rem] text-muted-foreground">
                Reported evaluation status: {humanize(reportedStatus)}
              </span>
            ) : null}
          </>
        }
        action={
          <>
            <Button asChild variant="outline">
              <Link to="/sources">Check Research Sources</Link>
            </Button>
            {connections.length > 0 && (
              <Button asChild variant="outline">
                <Link to={`/investigation/${investigation.id}?tab=discoveries`}>
                  Read hypotheses instead
                </Link>
              </Button>
            )}
          </>
        }
      />
    );
  }

  const confidenceCounts = evaluated.reduce(
    (acc, item) => {
      const meta = getConfidenceMeta(item.evaluation?.confidence);
      acc[meta.level] = (acc[meta.level] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="space-y-4">
      <Notice tone="info" icon={Sparkles} title="AI critique — a qualitative judgement, not proof">
        Each evaluation below is a language model&apos;s critical reading of an AI-generated
        hypothesis. It is not peer review, not a literature review, and not a scientific verdict.
        Confidence levels are qualitative model judgements; verify claims against primary sources.
      </Notice>

      {missing.length > 0 && running && (
        <Notice tone="info" title="Some hypotheses are still awaiting evaluation">
          {missing.length} of {paired.length} hypotheses have no critique yet. They will be assessed
          as the evaluation stage continues.
        </Notice>
      )}
      {missing.length > 0 && !running && completed && (
        <Notice tone="warning" title="Some hypotheses were not evaluated">
          The evaluator returned critiques for {evaluated.length} of {paired.length} hypotheses.
          The remaining {missing.length} are shown below as unevaluated.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <MetricTile
          icon={Scale}
          tone="sage"
          label="Critiques returned"
          value={evaluated.length}
          hint={`${paired.length} ${paired.length === 1 ? "hypothesis" : "hypotheses"} in this pass`}
        />
        <MetricTile
          tone="olive"
          label="High confidence"
          value={confidenceCounts.high ?? 0}
          hint="Model judgement only"
        />
        <MetricTile
          tone="default"
          label="Low / moderate"
          value={(confidenceCounts.low ?? 0) + (confidenceCounts.moderate ?? 0)}
          hint="Read these as tentative"
        />
      </div>

      <div className="density-space space-y-4">
        {evaluated.map((item) => (
          <EvaluationCard
            key={`evaluation-${item.index}`}
            evaluation={item.evaluation as Evaluation}
            title={item.title}
            index={item.index}
          />
        ))}
      </div>

      {missing.length > 0 && (
        <section>
          <p className="eyebrow mb-2 text-[0.62rem]">
            Unevaluated hypotheses ({missing.length})
          </p>
          <div className="density-space space-y-3">
            {missing.map((item) => (
              <MissingEvaluationCard
                key={`missing-${item.index}`}
                title={item.title}
                index={item.index}
                running={running}
                completed={completed}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
