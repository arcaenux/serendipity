import {
  Bookmark,
  Library,
  LoaderCircle,
  RotateCcw,
  Search,
  SearchX,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Notice } from "@/components/common/Notice";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/Tips";
import { PaperCard } from "@/components/investigation/PaperCard";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { searchLibrary } from "@/lib/api";
import { isAbortError } from "@/lib/download";
import { formatDate, formatRelative, truncate } from "@/lib/format";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";
import { clearPapers } from "@/lib/store";
import type { Paper } from "@/types";

const SEARCH_LIMITS = [5, 8, 12, 16];
const QUERY_MIN = 2;
const QUERY_MAX = 300;

const SEARCH_EXAMPLES = [
  "circadian rhythm creative problem solving",
  "urban soundscape attention",
  "fungal networks supply chain resilience",
  "improvisation diagnostic reasoning",
];

const TAB_TRIGGER =
  "h-11 flex-none gap-2 rounded-none px-3.5 text-[0.82rem] font-medium data-active:text-ink-strong after:bottom-0 after:h-[2px] after:bg-olive";

export default function LibraryPage() {
  useDocumentTitle("Research Library");
  const state = useWorkspace();
  const [tab, setTab] = useState<"search" | "saved">("search");

  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  const [results, setResults] = useState<Paper[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const requestSeq = useRef(0);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const validateQuery = (value: string): string | null => {
    const clean = value.trim();
    if (!clean) return "Enter a topic or phrase to search OpenAlex.";
    if (clean.length < QUERY_MIN) return `Enter at least ${QUERY_MIN} characters to search.`;
    if (clean.length > QUERY_MAX) return `Keep the search to ${QUERY_MAX} characters or fewer.`;
    return null;
  };

  const runSearch = async (override?: string) => {
    const raw = override ?? query;
    if (override !== undefined) setQuery(override);
    const clean = raw.trim();
    const problem = validateQuery(raw);
    setValidationError(problem);
    if (problem) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestSeq.current;

    setLoading(true);
    setSearchError(null);

    try {
      const response = await searchLibrary(clean, limit, controller.signal);
      if (requestId !== requestSeq.current) return;
      const nextResults = Array.isArray(response.results) ? response.results : [];
      setResults(nextResults);
      setResultCount(
        typeof response.count === "number" ? response.count : nextResults.length
      );
      setSubmittedQuery(clean);
      setHasSearched(true);
    } catch (error) {
      if (isAbortError(error)) return;
      if (requestId !== requestSeq.current) return;
      setResults([]);
      setResultCount(0);
      setSubmittedQuery(clean);
      setHasSearched(true);
      setSearchError(
        error instanceof Error && error.message
          ? error.message
          : "The OpenAlex search could not be completed."
      );
    } finally {
      if (requestId === requestSeq.current) setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runSearch();
  };

  const handleClearSearch = () => {
    abortRef.current?.abort();
    requestSeq.current += 1;
    setQuery("");
    setResults([]);
    setResultCount(0);
    setSubmittedQuery("");
    setHasSearched(false);
    setValidationError(null);
    setSearchError(null);
    setLoading(false);
  };

  const handleClearSaved = () => {
    const count = state.papers.length;
    clearPapers();
    setConfirmClear(false);
    toast.success("Saved papers cleared", {
      description: `${count} saved paper${count === 1 ? "" : "s"} removed from this browser.`,
    });
  };

  const queryLength = query.trim().length;

  return (
    <div className="page-container view-enter">
      <PageHeader
        eyebrow="Workspace"
        title="Research Library"
        description="Search scholarly works live through the backend's OpenAlex connection, then keep the papers you want to revisit. Search results are never stored unless you save a paper, and saved papers live only in this browser."
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as "search" | "saved")} className="gap-0">
        <TabsList
          variant="line"
          className="pretty-scroll mb-5 w-full justify-start gap-0 overflow-x-auto rounded-none border-b border-line-soft bg-transparent p-0 group-data-horizontal/tabs:h-auto"
        >
          <TabsTrigger value="search" className={TAB_TRIGGER}>
            <Search className="size-3.5" aria-hidden="true" />
            Search OpenAlex
          </TabsTrigger>
          <TabsTrigger value="saved" className={TAB_TRIGGER}>
            <Bookmark className="size-3.5" aria-hidden="true" />
            Saved papers
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-3 px-1.5 text-[0.66rem] font-semibold text-ink-soft tabular-nums">
              {state.papers.length}
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="search" className="outline-none">
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-label="Search OpenAlex"
            className="rounded-2xl border border-line bg-surface p-4 shadow-[0_22px_45px_-40px_rgba(18,39,28,0.55)] sm:p-5"
          >
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_170px_auto] lg:items-end">
              <div className="min-w-0">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Label
                    htmlFor="library-query"
                    className="text-[0.8rem] font-semibold text-ink-strong"
                  >
                    Search scholarly works
                  </Label>
                  <span
                    className={
                      queryLength > QUERY_MAX
                        ? "text-[0.7rem] font-semibold text-red tabular-nums"
                        : "text-[0.7rem] text-muted-foreground tabular-nums"
                    }
                  >
                    {queryLength} / {QUERY_MAX}
                  </span>
                </div>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="library-query"
                    type="search"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="e.g. circadian rhythms and creative problem solving"
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={validationError ? "library-query-error" : "library-query-hint"}
                    className="h-11 rounded-xl border-line bg-surface-2/50 pr-10 pl-10 text-[0.92rem] text-ink-strong placeholder:text-muted-foreground/80 focus-visible:border-olive/70 focus-visible:bg-surface focus-visible:ring-olive/20"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-3 hover:text-ink-strong"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <Label
                  htmlFor="library-limit"
                  className="mb-2 block text-[0.8rem] font-semibold text-ink-strong"
                >
                  Results to request
                </Label>
                <Select value={String(limit)} onValueChange={(value) => setLimit(Number(value))}>
                  <SelectTrigger
                    id="library-limit"
                    className="h-11 w-full rounded-xl border-line bg-surface-2/50 px-3 text-sm text-ink-strong focus-visible:border-olive/70 focus-visible:ring-olive/20"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEARCH_LIMITS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option} works
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" size="lg" disabled={loading} className="h-11 lg:min-w-[132px]">
                {loading ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    Searching…
                  </>
                ) : (
                  <>
                    <Search className="size-4" aria-hidden="true" />
                    Search
                  </>
                )}
              </Button>
            </div>

            <div className="mt-2 min-h-[20px]">
              {validationError ? (
                <p id="library-query-error" className="text-[0.78rem] font-medium text-red" role="alert">
                  {validationError}
                </p>
              ) : (
                <p id="library-query-hint" className="text-[0.74rem] text-muted-foreground">
                  Live OpenAlex lookup · 2–300 characters · results are not saved until you choose
                  Save paper.
                </p>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-3">
              <span className="mr-1 text-[0.74rem] font-medium text-muted-foreground">Try:</span>
              {SEARCH_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => void runSearch(example)}
                  className="rounded-full border border-line bg-surface px-2.5 py-1 text-[0.73rem] text-ink-soft transition-colors hover:border-olive/50 hover:bg-olive-soft/50 hover:text-ink-strong focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  {example}
                </button>
              ))}
            </div>
          </form>

          <div className="mt-5">
            {searchError && (
              <Notice
                tone="error"
                title="Search failed"
                className="mb-4"
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void runSearch(submittedQuery || query)}
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    Retry
                  </Button>
                }
              >
                {searchError} The backend could not complete this OpenAlex lookup. Check the
                backend status or try again.
              </Notice>
            )}

            {loading ? (
              <div aria-busy="true" aria-live="polite">
                <span className="sr-only">Searching OpenAlex…</span>
                <div className="mb-3 h-4 w-48 rounded-md bg-surface-3 skeleton-shimmer" aria-hidden="true" />
                <div className="space-y-3" aria-hidden="true">
                  {[0, 1, 2].map((index) => (
                    <div
                      key={index}
                      className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-5 w-28 bg-surface-3" />
                        <Skeleton className="h-8 w-24 rounded-lg bg-surface-3" />
                      </div>
                      <Skeleton className="mt-3 h-5 w-3/4 bg-surface-3" />
                      <Skeleton className="mt-2 h-3.5 w-1/2 bg-surface-3" />
                      <div className="mt-4 space-y-2">
                        <Skeleton className="h-3 w-full bg-surface-3" />
                        <Skeleton className="h-3 w-11/12 bg-surface-3" />
                        <Skeleton className="h-3 w-2/3 bg-surface-3" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : results.length > 0 ? (
              <div>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="eyebrow mb-1 text-[0.62rem]">Search results</p>
                    <h2 className="font-serif text-[1.25rem] font-medium text-ink-strong">
                      {results.length} {results.length === 1 ? "work" : "works"} for &ldquo;
                      {truncate(submittedQuery, 70)}&rdquo;
                    </h2>
                    <p className="mt-1 text-[0.76rem] text-muted-foreground">
                      {resultCount > results.length
                        ? `OpenAlex reported ${resultCount} matches; ${results.length} returned for this request.`
                        : "Returned directly from OpenAlex. Results are not stored."}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={handleClearSearch}>
                    Clear search
                  </Button>
                </div>
                <div className="density-space space-y-3">
                  {results.map((paper, index) => (
                    <PaperCard
                      key={`${paper.doi ?? paper.source ?? paper.title}-${index}`}
                      paper={paper}
                      index={index}
                      context={`OpenAlex library search: ${submittedQuery}`}
                    />
                  ))}
                </div>
              </div>
            ) : hasSearched && !searchError ? (
              <EmptyState
                icon={SearchX}
                title="No works found"
                description={`OpenAlex returned no records for "${truncate(submittedQuery, 80)}". Try broader or differently worded terms.`}
                action={
                  <Button type="button" variant="outline" onClick={handleClearSearch}>
                    Clear search
                  </Button>
                }
              />
            ) : !searchError ? (
              <div className="rounded-2xl border border-dashed border-line-strong bg-surface/50 p-6 text-center sm:p-8">
                <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-surface-3 text-ink-soft ring-1 ring-line">
                  <Library className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3.5 font-serif text-xl font-medium text-ink-strong">
                  Search real scholarly literature
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-[0.84rem] leading-relaxed text-ink-soft">
                  Enter a topic above or choose an example. Each result shows its title, authors,
                  year, citation count, abstract (when OpenAlex provides one) and DOI / record links.
                </p>
                <p className="mt-3 text-[0.75rem] text-muted-foreground">
                  Saved papers go to the Saved papers tab and stay in this browser only.
                </p>
              </div>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="saved" className="outline-none">
          {state.papers.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="No saved papers yet"
              description="Save papers from an investigation's literature list or from an OpenAlex search. They are kept in this browser and do not sync anywhere."
              action={
                <Button type="button" onClick={() => setTab("search")}>
                  <Search className="size-4" aria-hidden="true" />
                  Search OpenAlex
                </Button>
              }
            />
          ) : (
            <div>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="eyebrow mb-1 text-[0.62rem]">Saved papers</p>
                  <h2 className="font-serif text-[1.25rem] font-medium text-ink-strong">
                    {state.papers.length} saved {state.papers.length === 1 ? "paper" : "papers"}
                  </h2>
                  <p className="mt-1 text-[0.78rem] text-ink-soft">
                    Kept on this device only. Unsaving removes the paper from this browser.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmClear(true)}
                  className="border-red-line text-red hover:bg-red-soft"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Clear saved papers
                </Button>
              </div>
              <div className="density-space space-y-3">
                {state.papers.map((paper) => (
                  <div key={paper.id}>
                    <p className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1 text-[0.72rem] text-muted-foreground">
                      <span>Saved {formatRelative(paper.savedAt)}</span>
                      {paper.savedAt && (
                        <span title={formatDate(paper.savedAt, { time: true })}>
                          ({formatDate(paper.savedAt)})
                        </span>
                      )}
                      {paper.context && (
                        <span className="min-w-0 truncate">· {truncate(paper.context, 90)}</span>
                      )}
                    </p>
                    <PaperCard paper={paper} context={paper.context} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="border-line bg-surface">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-ink-strong">
              Clear all saved papers?
            </DialogTitle>
            <DialogDescription className="leading-relaxed text-ink-soft">
              This removes {state.papers.length} saved paper
              {state.papers.length === 1 ? "" : "s"} from this browser. Your investigations, saved
              discoveries and preferences are not changed. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Keep papers
            </Button>
            <Button variant="destructive" onClick={handleClearSaved}>
              <Trash2 className="size-4" aria-hidden="true" />
              Clear saved papers
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
