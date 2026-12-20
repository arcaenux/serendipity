import { ArrowUpRight, BookOpen, FlaskConical, MessageSquareQuote } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusPill } from "@/components/common/StatusPill";
import { useWorkspace } from "@/lib/hooks";
import { formatRelative } from "@/lib/format";

interface RecentInvestigationsProps {
  limit?: number;
}

export function RecentInvestigations({ limit = 4 }: RecentInvestigationsProps) {
  const state = useWorkspace();
  const rows = state.investigations.slice(0, limit);

  if (!rows.length) {
    return (
      <div className="flex items-center gap-3.5 rounded-2xl border border-dashed border-line-strong bg-surface/55 px-4 py-4">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-3 text-ink-soft">
          <MessageSquareQuote className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.86rem] font-semibold text-ink-strong">No investigations yet</p>
          <p className="mt-0.5 text-[0.8rem] leading-relaxed text-ink-soft">
            Your first research pass will appear here once you start one above.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {rows.map((investigation) => {
        const works = investigation.research?.length ?? 0;
        const hypotheses = investigation.discoveries?.connections?.length ?? 0;
        const completed = (investigation.stages ?? []).filter((stage) => stage.status === "completed").length;
        const total = (investigation.stages ?? []).length || 5;
        return (
          <Link
            key={investigation.id}
            to={`/investigation/${investigation.id}`}
            className="group flex flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_18px_36px_-28px_rgba(18,39,28,0.5)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <StatusPill status={investigation.status} />
                <ArrowUpRight
                  className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-olive-strong"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2.5 line-clamp-2 font-serif text-[1.05rem] leading-snug font-medium text-ink-strong">
                {investigation.question}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line-soft pt-3 text-[0.74rem] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <BookOpen className="size-3.5" aria-hidden="true" />
                {works} {works === 1 ? "work" : "works"}
              </span>
              <span className="inline-flex items-center gap-1">
                <FlaskConical className="size-3.5" aria-hidden="true" />
                {hypotheses} {hypotheses === 1 ? "hypothesis" : "hypotheses"}
              </span>
              <span>
                {investigation.status === "running" ? `${completed}/${total} stages` : formatRelative(investigation.createdAt)}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
