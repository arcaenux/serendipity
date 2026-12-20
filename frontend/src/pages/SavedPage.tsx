import {
  Bookmark,
  Download,
  Search,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CopyButton } from "@/components/common/CopyButton";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/Tips";
import { SavedDiscoveryCard, savedDiscoveryText } from "@/components/saved/SavedDiscoveryCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadTextFile } from "@/lib/download";
import { asText, toStringList, truncate } from "@/lib/format";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";
import { clearSaved, removeSaved } from "@/lib/store";
import { cn } from "@/lib/utils";

type SavedFilter = "all" | "evaluated" | "unevaluated";

function haystack(value: unknown): string {
  return asText(value).toLowerCase();
}

export default function SavedPage() {
  useDocumentTitle("Saved Discoveries");
  const state = useWorkspace();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SavedFilter>("all");
  const [confirmClear, setConfirmClear] = useState(false);

  const counts = useMemo(
    () => ({
      all: state.saved.length,
      evaluated: state.saved.filter((item) => Boolean(item.evaluation)).length,
      unevaluated: state.saved.filter((item) => !item.evaluation).length,
    }),
    [state.saved]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.saved.filter((entry) => {
      if (filter === "evaluated" && !entry.evaluation) return false;
      if (filter === "unevaluated" && entry.evaluation) return false;
      if (!needle) return true;
      const hay = [
        haystack(entry.question),
        haystack(entry.connection.title),
        haystack(entry.connection.hypothesis),
        haystack(entry.connection.explanation),
        toStringList(entry.connection.disciplines).join(" ").toLowerCase(),
        toStringList(entry.connection.supporting_evidence).join(" ").toLowerCase(),
      ].join(" ");
      return hay.includes(needle);
    });
  }, [state.saved, filter, query]);

  const allText = useMemo(
    () => state.saved.map(savedDiscoveryText).join("\n\n----------------\n\n"),
    [state.saved]
  );

  const handleRemove = (id: string) => {
    const entry = state.saved.find((item) => item.id === id);
    removeSaved(id);
    toast.message("Removed from Saved Discoveries", {
      description: entry ? truncate(asText(entry.connection.title) || entry.question, 80) : undefined,
    });
  };

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = downloadTextFile(
      `serendipity-saved-discoveries-${stamp}.json`,
      JSON.stringify(
        {
          app: "Serendipity",
          exportedAt: new Date().toISOString(),
          note: "AI-generated hypotheses and critiques are not proof. Snapshots stored locally.",
          saved: state.saved,
        },
        null,
        2
      ),
      "application/json;charset=utf-8"
    );
    if (ok) {
      toast.success("Saved discoveries exported", {
        description: `${state.saved.length} snapshot${state.saved.length === 1 ? "" : "s"} written as JSON.`,
      });
    } else {
      toast.error("Export failed", { description: "This browser blocked the file download." });
    }
  };

  const handleClear = () => {
    const count = state.saved.length;
    clearSaved();
    setConfirmClear(false);
    toast.success("Saved discoveries cleared", {
      description: `${count} snapshot${count === 1 ? "" : "s"} removed from this browser. Investigations and saved papers are kept.`,
    });
  };

  const hasSaved = state.saved.length > 0;
  const hasFilters = query.trim().length > 0 || filter !== "all";

  return (
    <div className="page-container view-enter">
      <PageHeader
        eyebrow="Workspace"
        title="Saved Discoveries"
        description="Snapshots of AI-generated hypotheses you kept, together with the critical evaluation returned for each one. Saved on this device only; snapshots are not proof."
        actions={
          hasSaved ? (
            <>
              <CopyButton
                text={allText}
                label="Copy all"
                copiedLabel="Copied all"
                onCopy={(ok) =>
                  ok
                    ? toast.success("Copied all saved discoveries")
                    : toast.error("Copy failed", {
                        description: "Clipboard access was blocked by the browser.",
                      })
                }
              />
              <Button type="button" variant="outline" onClick={handleExport}>
                <Download className="size-4" aria-hidden="true" />
                Export JSON
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmClear(true)}
                className="border-red-line text-red hover:bg-red-soft"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Clear all
              </Button>
            </>
          ) : undefined
        }
      />

      {!hasSaved ? (
        <EmptyState
          icon={Bookmark}
          title="No saved discoveries yet"
          description="When a research pass proposes hypotheses, press Save discovery on any card to keep a snapshot here. Each snapshot preserves the hypothesis, its supporting evidence and limitations, plus the critical evaluation if one was available."
          action={
            <>
              <Button asChild>
                <Link to="/discover">Start an investigation</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/investigations">Browse My Investigations</Link>
              </Button>
            </>
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Label htmlFor="saved-search" className="sr-only">
                Search saved discoveries
              </Label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="saved-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search saved discoveries…"
                className="h-10 rounded-xl border-line bg-surface pl-9 text-sm text-ink-strong focus-visible:border-olive/70 focus-visible:ring-olive/20"
              />
            </div>

            <div
              role="group"
              aria-label="Filter saved discoveries"
              className="flex flex-wrap gap-1.5"
            >
              {(
                [
                  { key: "all", label: "All" },
                  { key: "evaluated", label: "With critique" },
                  { key: "unevaluated", label: "Without critique" },
                ] as Array<{ key: SavedFilter; label: string }>
              ).map((item) => {
                const active = filter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.key)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[0.76rem] font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                      active
                        ? "border-ink bg-ink text-[#fbf8f0]"
                        : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink-strong"
                    )}
                  >
                    {item.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-[0.66rem] font-semibold tabular-nums",
                        active ? "bg-white/12 text-[#fbf8f0]" : "bg-surface-3 text-muted-foreground"
                      )}
                    >
                      {counts[item.key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No saved discoveries match"
              description="Try a different search phrase or filter."
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="density-space space-y-4">
              {filtered.map((entry) => (
                <SavedDiscoveryCard
                  key={entry.id}
                  entry={entry}
                  sourceExists={state.investigations.some(
                    (investigation) => investigation.id === entry.investigationId
                  )}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          )}

          <p className="mt-6 border-t border-line-soft pt-4 text-[0.74rem] leading-relaxed text-muted-foreground">
            {state.saved.length} saved {state.saved.length === 1 ? "snapshot" : "snapshots"} stored in
            this browser only{hasFilters ? ` · showing ${filtered.length} matching` : ""}. Snapshots
            update automatically while their source investigation is still streaming its evaluation,
            and remain readable if the source pass is later deleted.
          </p>
        </>
      )}

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-ink-strong">
              Clear all saved discoveries?
            </DialogTitle>
            <DialogDescription className="leading-relaxed text-ink-soft">
              This permanently removes {state.saved.length} saved discovery snapshot
              {state.saved.length === 1 ? "" : "s"} from this browser. Your investigations, saved
              papers and preferences are not changed. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Keep them
            </Button>
            <Button variant="destructive" onClick={handleClear}>
              <Trash2 className="size-4" aria-hidden="true" />
              Clear all saved discoveries
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
