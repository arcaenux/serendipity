import { BookOpen, Library } from "lucide-react";
import { EmptyState } from "@/components/common/Tips";
import { PaperCard } from "@/components/investigation/PaperCard";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import type { Investigation } from "@/types";

interface LiteratureTabProps {
  investigation: Investigation;
}

export function LiteratureTab({ investigation }: LiteratureTabProps) {
  const research = investigation.research ?? [];
  const running = investigation.status === "running";
  const stopped = investigation.status === "failed" || investigation.status === "interrupted";

  if (!research.length) {
    if (running) {
      return (
        <EmptyState
          icon={BookOpen}
          title="Searching OpenAlex literature"
          description="No works have arrived yet. Retrieved records appear here as soon as the literature stage returns them — nothing is pre-filled or simulated."
        />
      );
    }
    return (
      <EmptyState
        icon={Library}
        title={stopped ? "No literature was retrieved before stopping" : "No works retrieved"}
        description={
          stopped
            ? "This pass ended before OpenAlex returned any works, so there is no literature to show. Partial results, if any, remain in the other tabs."
            : "OpenAlex returned zero records for this question or the literature stage could not complete. Try broader terms, or check that the backend can reach OpenAlex."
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

  const withAbstract = research.filter((paper) => Boolean(paper.abstract?.trim())).length;
  const missingAbstract = research.length - withAbstract;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="eyebrow mb-1 text-[0.62rem]">Retrieved literature</p>
          <h3 className="font-serif text-[1.25rem] font-medium text-ink-strong">
            {research.length} OpenAlex {research.length === 1 ? "work" : "works"}
          </h3>
          <p className="mt-1 max-w-2xl text-[0.8rem] leading-relaxed text-ink-soft">
            Metadata comes directly from the live OpenAlex response for this question.
            {missingAbstract > 0
              ? ` ${missingAbstract} ${missingAbstract === 1 ? "record has" : "records have"} no abstract in OpenAlex; those are marked explicitly.`
              : " Every record includes an abstract."}
          </p>
        </div>
      </div>

      <div className="density-space space-y-3">
        {research.map((paper, index) => (
          <PaperCard
            key={`${paper.doi ?? paper.source ?? paper.title}-${index}`}
            paper={paper}
            context={investigation.question}
            index={index}
          />
        ))}
      </div>

      <p className="text-[0.74rem] leading-relaxed text-muted-foreground">
        Save any work to keep it in your local Research Library. Saved papers are stored only in
        this browser.
      </p>
    </div>
  );
}
