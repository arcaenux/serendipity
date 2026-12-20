import {
  ArrowRight,
  BookOpen,
  Bookmark,
  CheckCircle2,
  FlaskConical,
  Scale,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Notice } from "@/components/common/Notice";
import { MetricTile } from "@/components/common/Tips";
import { Button } from "@/components/ui/button";
import {
  asText,
  getVerdictMeta,
  humanize,
  pairEvaluations,
  truncate,
} from "@/lib/format";
import { useWorkspace } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Investigation, InvestigationTab } from "@/types";

interface OverviewTabProps {
  investigation: Investigation;
  onJump: (tab: InvestigationTab) => void;
}

export function OverviewTab({ investigation, onJump }: OverviewTabProps) {
  const state = useWorkspace();
  const research = investigation.research ?? [];
  const connections = investigation.discoveries?.connections ?? [];
  const evaluations = investigation.evaluation?.evaluations ?? [];
  const works = research.length;
  const hypotheses = connections.length;
  const evals = evaluations.length;
  const savedCount = state.saved.filter((item) => item.investigationId === investigation.id).length;
  const withAbstract = research.filter((paper) => asText(paper.abstract)).length;
  const paired = pairEvaluations(investigation).filter((item) => item.connection);
  const stages = investigation.stages ?? [];

  const status = investigation.status;
  let statusNotice: ReactNode;

  if (status === "running") {
    const active = stages.find((stage) => stage.status === "in_progress");
    const next = active ?? stages.find((stage) => stage.status === "waiting");
    statusNotice = (
      <Notice tone="info" title="Research pass in progress">
        {active ? (
          <>
            <span className="font-semibold">{active.label}</span>
            {active.detail ? ` — ${active.detail}` : active.description ? ` — ${active.description}` : ""}.
            Results appear in each tab as the backend actually reports them.
          </>
        ) : next ? (
          <>
            Waiting for <span className="font-semibold">{next.label}</span> to start. Nothing is
            shown here until a stage reports.
          </>
        ) : (
          "Waiting for the next stage to report. Results appear as they arrive."
        )}
      </Notice>
    );
  } else if (status === "failed") {
    statusNotice = (
      <Notice tone="error" title="Investigation failed">
        {asText(investigation.error) || "The research service reported an error before finishing."}{" "}
        Partial results gathered before the failure remain available in the tabs below.
      </Notice>
    );
  } else if (status === "interrupted") {
    statusNotice = (
      <Notice tone="warning" title="Investigation stopped before completion">
        {asText(investigation.error) || "This investigation was stopped before it finished."} Only
        the stages that completed are shown below.
      </Notice>
    );
  } else if (works === 0) {
    statusNotice = (
      <Notice
        tone="warning"
        title="No literature was retrieved"
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/sources">Check sources</Link>
          </Button>
        }
      >
        OpenAlex returned no works for this question, so no synthesis or hypotheses could be built
        on literature. Try a broader phrasing or check the OpenAlex source.
      </Notice>
    );
  } else if (hypotheses === 0) {
    const discoveryStatus = asText(investigation.discoveries?.status);
    const reason =
      asText(investigation.discoveries?.message) ||
      asText(investigation.evaluation?.reason) ||
      "The synthesis and hypothesis stages ended without proposing connections.";
    statusNotice = (
      <Notice
        tone="warning"
        title="No hypotheses were generated"
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/sources">Check sources</Link>
          </Button>
        }
      >
        {reason}
        {discoveryStatus && discoveryStatus !== "completed" ? (
          <span className="mt-1 block text-[0.76rem]">
            Reported stage status: {humanize(discoveryStatus)}
          </span>
        ) : null}
      </Notice>
    );
  } else if (evals === 0) {
    statusNotice = (
      <Notice
        tone="warning"
        title="Hypotheses generated without critical evaluation"
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/sources">Check sources</Link>
          </Button>
        }
      >
        {asText(investigation.evaluation?.reason) ||
          "The evaluation stage ended without assessments, so these hypotheses have not been criticised."}
      </Notice>
    );
  } else {
    statusNotice = (
      <Notice tone="success" icon={CheckCircle2} title="Research pass complete">
        {works} {works === 1 ? "work" : "works"} retrieved, {hypotheses}{" "}
        {hypotheses === 1 ? "hypothesis" : "hypotheses"} proposed and {evals}{" "}
        {evals === 1 ? "critique" : "critiques"} returned. Treat every hypothesis as a lead to test —
        not as a finding.
      </Notice>
    );
  }

  return (
    <div className="space-y-5">
      {statusNotice}

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <MetricTile
          icon={BookOpen}
          tone="sage"
          label="Works retrieved"
          value={works}
          hint={
            works > 0
              ? `${withAbstract} with abstract text`
              : status === "running"
                ? "Literature stage running"
                : "Nothing retrieved"
          }
        />
        <MetricTile
          icon={FlaskConical}
          tone="clay"
          label="Hypotheses"
          value={hypotheses}
          hint={hypotheses > 0 ? "AI-generated proposals" : "None generated"}
        />
        <MetricTile
          icon={Scale}
          tone="olive"
          label="Evaluated"
          value={hypotheses > 0 ? `${evals}/${hypotheses}` : evals}
          hint="Qualitative AI critiques"
        />
        <MetricTile
          icon={Bookmark}
          tone="default"
          label="Saved discoveries"
          value={savedCount}
          hint="From this pass, on this device"
        />
      </div>

      {paired.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow mb-1 text-[0.62rem]">Hypotheses at a glance</p>
              <h3 className="font-serif text-[1.2rem] font-medium text-ink-strong">
                What this pass proposed
              </h3>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onJump("discoveries")}>
              Open discoveries
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
          <ul className="divide-y divide-line-soft">
            {paired.slice(0, 4).map((item) => {
              const verdict = item.evaluation ? getVerdictMeta(item.evaluation.verdict) : null;
              return (
                <li key={item.index} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-lg border border-[#e2d2ab] bg-olive-soft px-1 font-serif text-[0.78rem] font-semibold text-olive-strong tabular-nums">
                    {String(item.index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.86rem] leading-snug font-medium break-words text-ink-strong">
                      {truncate(item.title, 140)}
                    </p>
                    <div className="mt-1">
                      {verdict ? (
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2 py-0.5 text-[0.66rem] font-semibold",
                            verdict.badgeClass
                          )}
                        >
                          {verdict.label}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-line bg-surface-3 px-2 py-0.5 text-[0.66rem] font-medium text-muted-foreground">
                          {status === "running" ? "Awaiting evaluation" : "Not evaluated"}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {paired.length > 4 && (
            <button
              type="button"
              onClick={() => onJump("discoveries")}
              className="mt-3 text-[0.78rem] font-semibold text-ink-strong underline decoration-olive/50 underline-offset-4 hover:decoration-olive"
            >
              Read all {paired.length} hypotheses
            </button>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-line-soft bg-surface-2/60 p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-olive" aria-hidden="true" />
          <div>
            <h3 className="text-[0.86rem] font-semibold text-ink-strong">
              Keep the evidence and the speculation separate
            </h3>
            <p className="mt-1 max-w-3xl text-[0.82rem] leading-relaxed text-ink-soft">
              Retrieved works are real OpenAlex records. Hypotheses and critical evaluations are
              AI-generated and labelled as such; confidence levels are qualitative model
              judgements, not proof. Verify every claim against primary sources.
            </p>
          </div>
        </div>
        <div className="mt-3.5 flex flex-wrap gap-2 border-t border-line-soft pt-3.5">
          <Button variant="outline" size="sm" onClick={() => onJump("literature")}>
            <BookOpen className="size-3.5" aria-hidden="true" />
            Literature ({works})
          </Button>
          <Button variant="outline" size="sm" onClick={() => onJump("discoveries")}>
            <FlaskConical className="size-3.5" aria-hidden="true" />
            Hypotheses ({hypotheses})
          </Button>
          <Button variant="outline" size="sm" onClick={() => onJump("evaluation")}>
            <Scale className="size-3.5" aria-hidden="true" />
            Evaluation ({evals})
          </Button>
          <Button variant="outline" size="sm" onClick={() => onJump("connections")}>
            Connections
          </Button>
        </div>
      </section>

      {status === "completed" && works > 0 && hypotheses > 0 && evals === 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-line bg-amber-soft/60 px-3.5 py-3 text-[0.8rem] leading-relaxed text-[#6f4f18]">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>Uncriticised hypotheses are weaker leads. Review them manually before relying on them.</span>
        </div>
      )}
    </div>
  );
}
