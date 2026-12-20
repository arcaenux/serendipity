import { Waypoints } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/Tips";
import { ConnectionMap } from "@/components/investigation/ConnectionMap";
import { Button } from "@/components/ui/button";
import type { Investigation } from "@/types";

interface ConnectionsTabProps {
  investigation: Investigation;
}

export function ConnectionsTab({ investigation }: ConnectionsTabProps) {
  const research = investigation.research ?? [];
  const connections = investigation.discoveries?.connections ?? [];
  const evaluations = investigation.evaluation?.evaluations ?? [];
  const running = investigation.status === "running";

  if (!research.length && !connections.length) {
    return (
      <EmptyState
        icon={Waypoints}
        title={running ? "Map awaiting research data" : "Nothing to map"}
        description={
          running
            ? "The provenance map draws only from retrieved works, AI hypotheses and returned critiques. Nodes and lines will appear once those stages actually report."
            : "This pass did not retrieve literature or generate hypotheses, so there is no provenance graph to draw."
        }
        action={
          !running ? (
            <>
              <Button asChild variant="outline">
                <Link to="/sources">Check Research Sources</Link>
              </Button>
              <Button asChild>
                <Link to="/discover">Try another question</Link>
              </Button>
            </>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow mb-1 text-[0.62rem]">Provenance view</p>
        <h3 className="font-serif text-[1.25rem] font-medium text-ink-strong">
          How this pass fits together
        </h3>
        <p className="mt-1 max-w-3xl text-[0.82rem] leading-relaxed text-ink-soft">
          {research.length} retrieved {research.length === 1 ? "work" : "works"}, {connections.length}{" "}
          {connections.length === 1 ? "hypothesis" : "hypotheses"} and {evaluations.length}{" "}
          {evaluations.length === 1 ? "evaluation" : "evaluations"}. Lines are drawn only from
          explicit evidence mentions and backend-paired critiques — not from keywords or guessed
          similarity.
        </p>
      </div>

      <ConnectionMap investigation={investigation} />

      {running && (
        <p className="text-[0.76rem] leading-relaxed text-muted-foreground">
          This pass is still running. The map will add nodes only when new data actually arrives.
        </p>
      )}
    </div>
  );
}
