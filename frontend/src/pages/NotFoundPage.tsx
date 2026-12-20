import { ArrowLeft, Bookmark, Compass, Search } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/lib/hooks";

const SUGGESTIONS = [
  {
    to: "/discover",
    label: "Discover",
    description: "Ask a research question and follow the live stages.",
    icon: Compass,
  },
  {
    to: "/library",
    label: "Research Library",
    description: "Search real OpenAlex works and keep saved papers.",
    icon: Search,
  },
  {
    to: "/saved",
    label: "Saved Discoveries",
    description: "Revisit hypotheses and critiques you kept locally.",
    icon: Bookmark,
  },
];

export default function NotFoundPage() {
  useDocumentTitle("Page not found");
  const location = useLocation();

  return (
    <div className="page-container flex min-h-[72vh] max-w-[920px] items-center view-enter">
      <div className="w-full overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_34px_70px_-52px_rgba(18,39,28,0.65)]">
        <div className="relative border-b border-line-soft bg-surface-2/60 px-6 py-6 sm:px-9 sm:py-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BrandMark size={34} />
              <div className="leading-none">
                <p className="font-serif text-[1.05rem] font-semibold text-ink-strong">
                  Serendipity
                </p>
                <p className="mt-1 text-[0.6rem] font-semibold tracking-[0.16em] text-ink-soft/70 uppercase">
                  Research studio
                </p>
              </div>
            </div>
            <p className="eyebrow text-[0.62rem] text-olive-strong">Error 404 · Off the map</p>
          </div>
          <div
            className="pointer-events-none absolute -top-5 right-6 font-serif text-[6.5rem] leading-none font-medium text-olive/10 select-none sm:right-10 sm:text-[8rem]"
            aria-hidden="true"
          >
            404
          </div>
        </div>

        <div className="px-6 py-7 sm:px-9 sm:py-9">
          <h1 className="max-w-xl font-serif text-[1.95rem] leading-[1.12] font-medium tracking-[-0.02em] text-ink-strong sm:text-[2.35rem]">
            This path hasn&apos;t been discovered yet.
          </h1>
          <p className="mt-3.5 max-w-xl text-[0.94rem] leading-relaxed text-ink-soft">
            There is no workspace view at{" "}
            <code className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[0.82rem] break-all text-ink-strong">
              {location.pathname}
            </code>
            . The link may be mistyped, or the page may belong to an older version of the studio.
            Your local investigations, saved items and preferences have not been changed.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button asChild>
              <Link to="/discover">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to Discover
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/investigations">Open My Investigations</Link>
            </Button>
          </div>

          <div className="mt-8 border-t border-line-soft pt-6">
            <p className="eyebrow mb-3 text-[0.62rem]">Where you can go instead</p>
            <ul className="grid gap-2.5 sm:grid-cols-3">
              {SUGGESTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="group flex h-full flex-col rounded-2xl border border-line bg-surface-2/45 p-3.5 transition-colors hover:border-olive/50 hover:bg-olive-soft/35 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                    >
                      <span className="inline-flex size-8 items-center justify-center rounded-xl bg-surface text-ink-soft ring-1 ring-line transition-colors group-hover:text-olive-strong">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="mt-2.5 font-serif text-[0.98rem] font-medium text-ink-strong">
                        {item.label}
                      </span>
                      <span className="mt-1 text-[0.76rem] leading-relaxed text-muted-foreground">
                        {item.description}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
