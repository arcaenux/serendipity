import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileQuestion,
  Quote,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  formatNumber,
  paperAuthors,
  sourceLinks,
  truncate,
  asText,
} from "@/lib/format";
import { useWorkspace } from "@/lib/hooks";
import { paperKey, togglePaper } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Paper } from "@/types";

interface PaperCardProps {
  paper: Paper;
  context?: string;
  index?: number;
  className?: string;
  onRemove?: () => void;
}

export function PaperCard({ paper, context = "", index, className, onRemove }: PaperCardProps) {
  const state = useWorkspace();
  const [expanded, setExpanded] = useState(false);

  const key = paperKey(paper);
  const saved = state.papers.some((item) => (item.key || paperKey(item)) === key);

  const title = asText(paper.title) || "Untitled work";
  const authors = paperAuthors(paper);
  const year = typeof paper.year === "number" && Number.isFinite(paper.year) ? paper.year : null;
  const hasCitations = typeof paper.citations === "number" && Number.isFinite(paper.citations);
  const abstract = asText(paper.abstract);
  const links = sourceLinks(paper);

  const handleSave = () => {
    const result = togglePaper(paper, context || "Saved from Serendipity");
    if (result.saved) {
      toast.success("Paper saved to Research Library", {
        description: truncate(title, 80),
      });
    } else {
      toast.message("Paper removed from Research Library", {
        description: truncate(title, 80),
      });
      onRemove?.();
    }
  };

  return (
    <article
      className={cn(
        "group rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:p-5",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[0.7rem] text-muted-foreground">
          {typeof index === "number" && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-surface-3 px-1.5 font-semibold text-ink-soft tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-medium text-sage-ink">
            <Quote className="size-3" aria-hidden="true" />
            OpenAlex work
          </span>
        </div>

        <Button
          type="button"
          variant={saved ? "secondary" : "outline"}
          size="sm"
          onClick={handleSave}
          aria-pressed={saved}
          className={cn("shrink-0", saved && "text-ink-strong")}
        >
          {saved ? (
            <BookmarkCheck className="size-3.5 text-green" aria-hidden="true" />
          ) : (
            <Bookmark className="size-3.5" aria-hidden="true" />
          )}
          {saved ? "Saved" : "Save paper"}
        </Button>
      </div>

      <h3 className="mt-2.5 font-serif text-[1.15rem] leading-snug font-medium break-words text-ink-strong">
        {title}
      </h3>

      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.78rem] text-ink-soft">
        <span>{authors || "Authors not listed"}</span>
        <span aria-hidden="true" className="text-line-strong">
          ·
        </span>
        <span>{year !== null ? year : <span className="text-muted-foreground">Year not listed</span>}</span>
        <span aria-hidden="true" className="text-line-strong">
          ·
        </span>
        <span className={cn(!hasCitations && "text-muted-foreground")}>
          {hasCitations ? `${formatNumber(paper.citations)} citation${paper.citations === 1 ? "" : "s"}` : "Citations not listed"}
        </span>
      </div>

      <div className="mt-3">
        {abstract ? (
          <>
            <p
              className={cn(
                "text-[0.84rem] leading-relaxed whitespace-pre-line break-words text-ink-soft",
                !expanded && "line-clamp-3"
              )}
            >
              {abstract}
            </p>
            {abstract.length > 220 && (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
                className="mt-2 inline-flex items-center gap-1 text-[0.75rem] font-semibold text-ink-strong underline decoration-olive/50 underline-offset-4 transition-colors hover:decoration-olive"
              >
                {expanded ? "Show less" : "Read full abstract"}
                {expanded ? (
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-line-strong bg-surface-2/70 px-3 py-2.5 text-[0.78rem] text-muted-foreground">
            <FileQuestion className="mt-0.5 size-3.5 shrink-0 text-amber" aria-hidden="true" />
            <span>
              <span className="font-medium text-ink-soft">Abstract not available.</span> OpenAlex
              did not include an abstract for this record, so none is shown.
            </span>
          </div>
        )}
      </div>

      {(links.length > 0 || paper.doi) && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[0.74rem] font-medium text-ink-strong transition-colors hover:border-olive/50 hover:bg-olive-soft/40"
            >
              {link.label}
              <ExternalLink className="size-3 text-muted-foreground" aria-hidden="true" />
            </a>
          ))}
          {paper.doi && links.length === 0 && (
            <span className="text-[0.74rem] text-muted-foreground">
              DOI listed but not a valid link: {truncate(paper.doi, 48)}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
