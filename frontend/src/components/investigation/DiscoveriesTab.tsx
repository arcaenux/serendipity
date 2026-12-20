import { FlaskConical, Lightbulb, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Notice } from "@/components/common/Notice";
import { EmptyState } from "@/components/common/Tips";
import { ConnectionCard } from "@/components/investigation/ConnectionCard";
import { Button } from "@/components/ui/button";
import { asText, humanize, pairEvaluations } from "@/lib/format";
import type { Investigation } from "@/types";

interface DiscoveriesTabProps {
  investigation: Investigation;
}

export function DiscoveriesTab({ investigation }: DiscoveriesTabProps) {
  const running = investigation.status === "running";
  const stopped = investigation.status === "failed" || investigation.status === "interrupted";
  const research = investigation.research ?? [];
  const discoveries = investigation.discoveries;
  const paired = pairEvaluations(investigation);
  const connectionItems = paired.filter((item) => item.connection);

  if (!connectionItems.length) {
    const reason =
      asText(discoveries?.message) ||
      asText(investigation.evaluation?.reason) ||
      (stopped
        ? "This pass stopped before any hypotheses were generated."
        : running
          ? "No hypotheses have arrived yet."
          : "The hypothesis stage ended without proposing connections.");

    if (running) {
      return (
        <EmptyState
          icon={FlaskConical}
          title={research.length ? "Synthesising across disciplines" : "Waiting for literature"}
          description={
            research.length
              ? `${research.length} ${research.length === 1 ? "work has" : "works have"} been retrieved. The backend is still synthesising and proposing hypotheses — nothing is shown until it reports.`
              : "Synthesis can only begin after OpenAlex literature arrives. This view will update as soon as the backend reports a stage."
          }
        />
      );
    }

    return (
      <EmptyState
        icon={Lightbulb}
        title="No hypotheses were generated"
        description={
          <>
            {reason}
            {discoveries?.status && discoveries.status !== "completed" ? (
              <span className="mt-2 block text-[0.76rem] text-muted-foreground">
                Reported stage status: {humanize(discoveries.status)}
              </span>
            ) : null}
          </>
        }
        action={
          <>
            <Button asChild variant="outline">
              <Link to="/sources">Check Research Sources</Link>
            </Button>
            <Button asChild>
              <Link to="/discover">Try another question</Link>
            </Button>
          </>
        }
      />
    );
  }

  const evaluatedCount = connectionItems.filter((item) => item.evaluation).length;

  return (
    <div className="space-y-4">
      <Notice
        tone="warning"
        icon={Sparkles}
        title="AI-generated hypotheses — leads to test, not findings"
      >
        These connections were proposed by a language model from the retrieved literature. They
        may be wrong, partial or already refuted. Check the evidence and the critical evaluation
        before taking any of them seriously.
      </Notice>

      {running && evaluatedCount < connectionItems.length && (
        <Notice tone="info" title="Critical evaluation is still running">
          {evaluatedCount === 0
            ? "The critic has not returned assessments yet. Hypotheses are shown as soon as they arrive; their evaluations will appear when the evaluation stage completes."
            : `${evaluatedCount} of ${connectionItems.length} hypotheses have critiques so far. The rest are still awaiting assessment.`}
        </Notice>
      )}

      <div className="density-space space-y-4">
        {connectionItems.map((item) => (
          <ConnectionCard
            key={`connection-${item.index}`}
            investigationId={investigation.id}
            index={item.index}
            connection={item.connection!}
            evaluation={item.evaluation}
          />
        ))}
      </div>

      <p className="text-[0.74rem] leading-relaxed text-muted-foreground">
        Save a discovery to keep this snapshot, together with its evaluation if one is available,
        in Saved Discoveries on this device.
      </p>
    </div>
  );
}
