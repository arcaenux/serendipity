import {
  ArrowUpRight,
  BookOpen,
  Database,
  Download,
  FlaskConical,
  RotateCcw,
  Square,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Link, matchPath, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { CopyButton } from "@/components/common/CopyButton";
import { Notice } from "@/components/common/Notice";
import { StatusPill } from "@/components/common/StatusPill";
import { MetricTile } from "@/components/common/Tips";
import { Button } from "@/components/ui/button";
import { useAppStatus } from "@/context/status";
import { useWorkspace } from "@/lib/hooks";
import { downloadTextFile } from "@/lib/download";
import {
  formatDuration,
  getConfidenceMeta,
  getDisciplines,
  getVerdictMeta,
  pairEvaluations,
  plainTextSummary,
  truncate,
} from "@/lib/format";
import { abortInvestigation, rerunInvestigation } from "@/lib/runner";
import { STAGE_DEFS, getStorageSize } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Investigation } from "@/types";

interface ContextPanelContentProps {
  onNavigate?: () => void;
  onClose?: () => void;
}

function PanelLink({
  to,
  children,
  onNavigate,
}: {
  to: string;
  children: ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className="inline-flex items-center gap-1.5 text-[0.825rem] font-semibold text-ink-strong underline decoration-olive/50 underline-offset-4 transition-colors hover:decoration-olive"
    >
      {children}
      <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

function ContextMetric({
  icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return <MetricTile icon={icon} label={label} value={value} hint={hint} className="px-3 py-2.5" />;
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-2 text-[0.65rem]">{children}</p>;
}

function RecentInvestigations({
  investigation,
  onNavigate,
}: {
  investigation?: Investigation;
  onNavigate?: () => void;
}) {
  const state = useWorkspace();
  const rows = state.investigations.slice(0, 5);
  return (
    <div className="surface-panel space-y-4">
      {rows.length === 0 ? (
        <p className="text-sm leading-relaxed text-ink-soft">
          No investigations yet. Start with a question in Discover and the staged research pass will
          appear here.
        </p>
      ) : (
        <ul className="density-space space-y-2">
          {rows.map((item) => (
            <li key={item.id}>
              <Link
                to={`/investigation/${item.id}`}
                onClick={onNavigate}
                className={cn(
                  "group flex items-start gap-2 rounded-xl border px-3 py-2.5 transition-colors",
                  item.id === investigation?.id
                    ? "border-olive/40 bg-olive-soft/60"
                    : "border-line-soft bg-surface hover:border-line-strong"
                )}
              >
                <span className="mt-0.5 shrink-0">
                  <StatusPill status={item.status} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[0.825rem] leading-snug font-medium text-ink-strong">
                    {item.question}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PanelLink to="/discover" onNavigate={onNavigate}>
        Start another investigation
      </PanelLink>
    </div>
  );
}

function InvestigationContext({
  investigation,
  savedCount,
  onNavigate,
}: {
  investigation: Investigation;
  savedCount: number;
  onNavigate?: () => void;
}) {
  const paired = useMemo(() => pairEvaluations(investigation), [investigation]);
  const summary = useMemo(() => plainTextSummary(investigation), [investigation]);
  const disciplines = useMemo(() => getDisciplines(investigation), [investigation]);
  const stages = investigation.stages ?? [];
  const completedStages = stages.filter((stage) => stage.status === "completed").length;
  const totalStages = stages.length || STAGE_DEFS.length;
  const progress = totalStages ? Math.round((completedStages / totalStages) * 100) : 0;

  const hypotheses = investigation.discoveries?.connections?.length ?? 0;
  const evaluations = investigation.evaluation?.evaluations?.length ?? 0;

  const handleRerun = () => {
    rerunInvestigation(investigation);
    onNavigate?.();
  };

  const handleStop = () => {
    if (abortInvestigation(investigation.id)) {
      // Feedback is provided by the runner once the stream closes.
    }
  };

  const handleExport = () => {
    const safeName = investigation.question
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    const ok = downloadTextFile(
      `serendipity-${safeName || "investigation"}.txt`,
      summary,
      "text/plain;charset=utf-8"
    );
    if (ok) toast.success("Summary downloaded");
    else toast.error("Download failed", { description: "This browser blocked the file download." });
  };

  return (
    <div className="density-space space-y-5">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <StatusPill status={investigation.status} size="md" />
          {investigation.durationMs != null && (
            <span className="text-xs text-muted-foreground">
              {formatDuration(investigation.durationMs)}
            </span>
          )}
        </div>
        <p className="font-serif text-[1.12rem] leading-snug text-ink-strong">
          {investigation.question}
        </p>
      </div>

      {(investigation.status === "running" || completedStages > 0) && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[0.7rem] font-medium text-muted-foreground">
            <span>Stages completed</span>
            <span className="tabular-nums">
              {completedStages}/{totalStages}
            </span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-surface-3"
            role="progressbar"
            aria-label="Stages completed"
            aria-valuemin={0}
            aria-valuemax={totalStages}
            aria-valuenow={completedStages}
          >
            <div
              className="h-full rounded-full bg-olive transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1.5 text-[0.7rem] text-muted-foreground">
            {completedStages} of {totalStages} stages completed
            {investigation.status === "running" ? " · more may follow" : ""}
          </p>
        </div>
      )}

      <div className="density-gap grid grid-cols-2 gap-2.5">
        <ContextMetric
          icon={BookOpen}
          label="Works retrieved"
          value={investigation.research.length}
          hint={investigation.research.length ? "OpenAlex records" : "None retrieved"}
        />
        <ContextMetric
          icon={FlaskConical}
          label="Hypotheses"
          value={hypotheses}
          hint={hypotheses ? "AI-generated" : "None generated"}
        />
        <ContextMetric
          icon={BookOpen}
          label="Evaluated"
          value={`${evaluations}/${hypotheses || "—"}`}
          hint="Critical assessments"
        />
        <ContextMetric
          icon={BookOpen}
          label="Saved"
          value={savedCount}
          hint="From this investigation"
        />
      </div>

      {investigation.warnings.length > 0 && (
        <Notice tone="warning" title={`${investigation.warnings.length} caveat${investigation.warnings.length === 1 ? "" : "s"}`}>
          <ul className="list-disc space-y-1 pl-4">
            {investigation.warnings.slice(0, 4).map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </Notice>
      )}

      {disciplines.length > 0 && (
        <div>
          <SectionLabel>Disciplines in play</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {disciplines.map((discipline) => (
              <span
                key={discipline}
                className="rounded-full border border-line bg-surface px-2.5 py-1 text-[0.7rem] font-medium text-ink-soft"
              >
                {discipline}
              </span>
            ))}
          </div>
        </div>
      )}

      {paired.length > 0 && (
        <div>
          <SectionLabel>Critical reading</SectionLabel>
          <ul className="density-space space-y-2">
            {paired.map((item) => {
              if (!item.evaluation && !item.connection) return null;
              const verdict = item.evaluation ? getVerdictMeta(item.evaluation.verdict) : null;
              const confidence = item.evaluation ? getConfidenceMeta(item.evaluation.confidence) : null;
              return (
                <li
                  key={`${item.index}-${item.title}`}
                  className="rounded-xl border border-line-soft bg-surface px-3 py-2.5"
                >
                  <p className="line-clamp-2 text-[0.8rem] leading-snug font-medium text-ink-strong">
                    {truncate(item.title, 90)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {verdict ? (
                      <span className={cn("rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold", verdict.badgeClass)}>
                        {verdict.label}
                      </span>
                    ) : (
                      <span className="rounded-full border border-line bg-surface-3 px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
                        Not evaluated
                      </span>
                    )}
                    {confidence && confidence.level !== "unknown" && (
                      <span className="text-[0.68rem] text-muted-foreground">
                        {confidence.label}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-line-soft bg-surface-2 px-3.5 py-3">
        <p className="text-[0.72rem] leading-relaxed text-ink-soft">
          Hypotheses are AI-generated proposals and confidence values are qualitative model
          judgements — not scientific proof. Verify claims against primary sources.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {investigation.status === "running" ? (
          <Button variant="outline" size="sm" onClick={handleStop} className="border-red-line text-red hover:bg-red-soft">
            <Square className="size-3.5" aria-hidden="true" />
            Stop investigation
          </Button>
        ) : (
          <>
            <Button variant="outline" size="sm" onClick={handleRerun}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Run again
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="size-3.5" aria-hidden="true" />
              Export summary
            </Button>
            <CopyButton text={summary} label="Copy summary" />
          </>
        )}
      </div>

      <PanelLink to="/investigations" onNavigate={onNavigate}>
        All investigations
      </PanelLink>
    </div>
  );
}

export function ContextPanelContent({ onNavigate, onClose }: ContextPanelContentProps) {
  const location = useLocation();
  const state = useWorkspace();
  const { status, loading, error, refresh } = useAppStatus();
  const pathname = location.pathname;

  const match = matchPath("/investigation/:id", pathname);
  const investigationId = match?.params.id;
  const investigation = investigationId
    ? state.investigations.find((item) => item.id === investigationId) ?? null
    : null;

  const panelTitle = (() => {
    if (pathname.startsWith("/investigation/")) return "Investigation context";
    if (pathname === "/library") return "Library context";
    if (pathname === "/saved") return "Saved collection";
    if (pathname === "/investigations") return "Research queue";
    if (pathname === "/history") return "History at a glance";
    if (pathname === "/sources") return "Source health";
    if (pathname === "/settings") return "Workspace limits";
    if (pathname === "/discover") return "How discovery works";
    return "Workspace context";
  })();

  let body: ReactNode;
  let title = panelTitle;

  if (pathname.startsWith("/investigation/")) {
    title = investigation ? "Investigation context" : "Investigation context";
    if (!investigation) {
      body = (
        <div className="space-y-4">
          <Notice tone="warning" title="Not in local history">
            This investigation ID is not stored in this browser. It may have been deleted, cleared,
            or opened from a different device.
          </Notice>
          <PanelLink to="/investigations" onNavigate={onNavigate}>
            Back to My Investigations
          </PanelLink>
        </div>
      );
    } else {
      const savedCount = state.saved.filter((item) => item.investigationId === investigation.id).length;
      body = <InvestigationContext investigation={investigation} savedCount={savedCount} onNavigate={onNavigate} />;
    }
  } else if (pathname === "/discover") {
    body = (
      <div className="density-space space-y-5">
        <p className="text-sm leading-relaxed text-ink-soft">
          Each investigation runs a genuine five-stage pass. Stages report waiting, in-progress,
          completed, skipped or failed — never invented percentages.
        </p>
        <ol className="space-y-3">
          {STAGE_DEFS.map((stage, index) => (
            <li key={stage.id} className="flex gap-3">
              <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-[#e2d2ab] bg-olive-soft text-[0.7rem] font-semibold text-olive-strong">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[0.82rem] font-semibold text-ink-strong">{stage.label}</p>
                <p className="mt-0.5 text-[0.78rem] leading-relaxed text-ink-soft">
                  {stage.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <Notice tone="neutral" icon={FlaskConical} title="Labelled as AI-generated">
          Hypotheses come from a language model and critiques are qualitative model judgements.
          Neither is proof. The app keeps them visually separate from retrieved literature.
        </Notice>
        <div className="rounded-xl border border-line-soft bg-surface px-3.5 py-3 text-[0.78rem] leading-relaxed text-ink-soft">
          Your history, saved items and preferences are stored only in this browser — there is no
          account or backend sync.
        </div>
        <PanelLink to="/sources" onNavigate={onNavigate}>
          Check research sources
        </PanelLink>
      </div>
    );
  } else if (pathname === "/sources") {
    const services = status?.services;
    body = (
      <div className="density-space space-y-5">
        {error && (
          <Notice tone="error" title="Backend unreachable">
            {error}
          </Notice>
        )}
        <div className="density-space space-y-2.5">
          {[
            {
              name: "OpenAlex",
              detail: services ? (services.openalex.configured ? "Configured" : "Not configured") : "Loading…",
              ok: Boolean(services?.openalex.configured),
            },
            {
              name: "OpenRouter",
              detail: services
                ? services.openrouter.configured
                  ? `Active model: ${services.openrouter.model || "not reported"}`
                  : "API key not configured"
                : "Loading…",
              ok: Boolean(services?.openrouter.configured),
            },
            {
              name: "Sentry",
              detail: services ? (services.sentry.configured ? "Error reporting configured" : "Not configured") : "Loading…",
              ok: Boolean(services?.sentry.configured),
            },
          ].map((service) => (
            <div
              key={service.name}
              className="rounded-xl border border-line-soft bg-surface px-3.5 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[0.82rem] font-semibold text-ink-strong">{service.name}</p>
                <span
                  className={cn(
                    "size-2 rounded-full",
                    service.ok ? "bg-green" : "bg-amber"
                  )}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-[0.76rem] leading-relaxed break-words text-ink-soft">
                {service.detail}
              </p>
            </div>
          ))}
        </div>
        <p className="text-[0.78rem] leading-relaxed text-ink-soft">
          OpenAlex supplies real literature records. OpenRouter powers hypothesis generation and
          critical evaluation. Sentry reports backend errors when configured.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh status"}
          </Button>
        </div>
        <PanelLink to="/sources" onNavigate={onNavigate}>
          Open source diagnostics
        </PanelLink>
      </div>
    );
  } else if (pathname === "/library") {
    body = (
      <div className="density-space space-y-5">
        <p className="text-sm leading-relaxed text-ink-soft">
          Search OpenAlex live for scholarly works, then save papers you want to return to. Saved
          papers are kept in this browser only.
        </p>
        <div className="density-gap grid grid-cols-2 gap-2.5">
          <ContextMetric icon={BookOpen} label="Saved papers" value={state.papers.length} hint="On this device" />
          <ContextMetric
            icon={Database}
            label="OpenAlex"
            value={status?.services.openalex.configured ? "Ready" : "—"}
            hint="Live search source"
          />
        </div>
        {state.papers.length > 0 && (
          <div>
            <SectionLabel>Recently saved</SectionLabel>
            <ul className="space-y-2">
              {state.papers.slice(0, 3).map((paper) => (
                <li key={paper.id} className="rounded-xl border border-line-soft bg-surface px-3 py-2.5">
                  <p className="line-clamp-2 text-[0.8rem] leading-snug font-medium text-ink-strong">
                    {paper.title || "Untitled work"}
                  </p>
                  <p className="mt-1 text-[0.7rem] text-muted-foreground">
                    {paper.year ?? "Year not listed"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <PanelLink to="/saved" onNavigate={onNavigate}>
          Open saved papers
        </PanelLink>
      </div>
    );
  } else if (pathname === "/saved") {
    const withEval = state.saved.filter((item) => item.evaluation).length;
    body = (
      <div className="density-space space-y-5">
        <p className="text-sm leading-relaxed text-ink-soft">
          Saved discoveries are snapshots of AI-generated hypotheses, paired with the critical
          evaluation available when they were saved.
        </p>
        <div className="density-gap grid grid-cols-2 gap-2.5">
          <ContextMetric icon={BookOpen} label="Saved" value={state.saved.length} hint="Total snapshots" />
          <ContextMetric icon={FlaskConical} label="Evaluated" value={withEval} hint="With critique attached" />
        </div>
        <Notice tone="neutral" title="Not proof">
          Saving a discovery does not validate it. Confidence values are the model&apos;s qualitative
          judgement and should be tested against the literature.
        </Notice>
        <PanelLink to="/library" onNavigate={onNavigate}>
          Browse saved papers
        </PanelLink>
      </div>
    );
  } else if (pathname === "/investigations" || pathname === "/history") {
    body = (
      <div className="density-space space-y-5">
        <p className="text-sm leading-relaxed text-ink-soft">
          {pathname === "/history"
            ? "A timeline of every research pass stored in this browser. History is local and capped to keep storage bounded."
            : "All investigations started in this browser. Running passes keep streaming if you move between pages."}
        </p>
        <RecentInvestigations investigation={investigation ?? undefined} onNavigate={onNavigate} />
        <PanelLink to="/discover" onNavigate={onNavigate}>
          Start a new investigation
        </PanelLink>
      </div>
    );
  } else if (pathname === "/settings") {
    const bytes = getStorageSize();
    const sizeLabel = bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
    body = (
      <div className="density-space space-y-5">
        <p className="text-sm leading-relaxed text-ink-soft">
          Workspace preferences are stored alongside your local data in this browser.
        </p>
        <dl className="density-space space-y-2.5">
          {[
            ["Default works per investigation", String(state.prefs.limit)],
            ["Density", state.prefs.compact ? "Compact" : "Comfortable"],
            ["Motion", state.prefs.reduceMotion ? "Reduced" : "Full"],
            ["Local storage used", sizeLabel],
            ["Saved investigations", String(state.investigations.length)],
            ["Saved discoveries", String(state.saved.length)],
            ["Saved papers", String(state.papers.length)],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-surface px-3.5 py-2.5"
            >
              <dt className="text-[0.78rem] text-ink-soft">{label}</dt>
              <dd className="text-[0.78rem] font-semibold text-ink-strong">{value}</dd>
            </div>
          ))}
        </dl>
        <Notice tone="neutral" title="Device-only storage">
          There is no backend account or sync API. Clearing browser data removes the workspace
          permanently.
        </Notice>
      </div>
    );
  } else {
    body = (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-ink-soft">
          Use the workspace navigation to start an investigation or browse your local research
          history.
        </p>
        <PanelLink to="/discover" onNavigate={onNavigate}>
          Open Discover
        </PanelLink>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line-soft px-5 py-4">
        <div className="min-w-0">
          <p className="eyebrow text-[0.62rem]">Context</p>
          <h2 className="truncate font-serif text-[1.05rem] font-medium text-ink-strong">{title}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[0.6rem] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Local only
          </span>
          {onClose && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label="Close context panel"
              className="text-ink-soft hover:bg-surface-3"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <div className="pretty-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <div className="view-enter">{body}</div>
      </div>
    </div>
  );
}
