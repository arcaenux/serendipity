import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  LoaderCircle,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Notice } from "@/components/common/Notice";
import { PageHeader, SectionHeading } from "@/components/common/PageHeader";
import { MetricTile } from "@/components/common/Tips";
import { Button } from "@/components/ui/button";
import { useAppStatus } from "@/context/status";
import { checkOpenAlex } from "@/lib/api";
import { useDocumentTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { SourceCheckResponse } from "@/types";

type BadgeTone = "ok" | "off" | "pending";

function ConfigBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  const styles: Record<BadgeTone, string> = {
    ok: "border-[#c8dccb] bg-green-soft text-green",
    off: "border-amber-line bg-amber-soft text-[#7d5719]",
    pending: "border-line bg-surface-3 text-ink-soft",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.68rem] font-semibold",
        styles[tone]
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          tone === "ok" ? "bg-green" : tone === "off" ? "bg-amber" : "bg-muted-2"
        )}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}

interface ServiceCardProps {
  icon: LucideIcon;
  iconTint: string;
  name: string;
  strap: string;
  badge: ReactNode;
  description: string;
  rows: Array<{ label: string; value: ReactNode }>;
  children?: ReactNode;
}

function ServiceCard({
  icon: Icon,
  iconTint,
  name,
  strap,
  badge,
  description,
  rows,
  children,
}: ServiceCardProps) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4 shadow-[0_22px_46px_-42px_rgba(18,39,28,0.55)] sm:p-5">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line-soft",
              iconTint
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-serif text-[1.12rem] leading-tight font-medium text-ink-strong">
              {name}
            </h3>
            <p className="mt-0.5 text-[0.68rem] tracking-wide text-muted-foreground uppercase">
              {strap}
            </p>
          </div>
        </div>
        {badge}
      </div>

      <p className="mt-3.5 text-[0.83rem] leading-relaxed text-ink-soft">{description}</p>

      <dl className="mt-4 space-y-2 border-t border-line-soft pt-3.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3 text-[0.78rem]">
            <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
            <dd className="min-w-0 text-right font-medium break-words text-ink-strong">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {children && <div className="mt-4 border-t border-line-soft pt-3.5">{children}</div>}
    </article>
  );
}

export default function SourcesPage() {
  useDocumentTitle("Research Sources");
  const { status, loading, error, refresh } = useAppStatus();
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<SourceCheckResponse | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const services = status?.services;
  const openalex = services?.openalex;
  const openrouter = services?.openrouter;
  const sentry = services?.sentry;

  const openalexTone: BadgeTone = !status ? "pending" : openalex?.configured ? "ok" : "off";
  const openrouterTone: BadgeTone = !status ? "pending" : openrouter?.configured ? "ok" : "off";
  const sentryTone: BadgeTone = !status ? "pending" : sentry?.configured ? "ok" : "off";

  const handleCheck = async () => {
    setChecking(true);
    setCheckError(null);
    setCheckResult(null);
    try {
      const result = await checkOpenAlex();
      if (!mountedRef.current) return;
      setCheckResult(result);
    } catch (err) {
      if (!mountedRef.current) return;
      setCheckError(
        err instanceof Error && err.message
          ? err.message
          : "OpenAlex could not be reached from the backend."
      );
    } finally {
      if (mountedRef.current) setChecking(false);
    }
  };

  const limits = status?.limits;

  return (
    <div className="page-container view-enter">
      <PageHeader
        eyebrow="Tools"
        title="Research Sources"
        description="Live status reported by the backend's /api/status endpoint, plus an on-demand reachability check for OpenAlex. No API keys or secret values are ever sent to this page."
        actions={
          <Button type="button" variant="outline" onClick={refresh} disabled={loading}>
            <RefreshCw
              className={cn("size-4", loading && "animate-spin")}
              aria-hidden="true"
            />
            {loading ? "Refreshing…" : "Refresh status"}
          </Button>
        }
      />

      {error && (
        <Notice
          tone="error"
          title="Backend unreachable"
          className="mb-5"
          action={
            <Button type="button" variant="outline" size="sm" onClick={refresh}>
              Retry
            </Button>
          }
        >
          {error} Service configuration below is shown as pending until the backend responds.
        </Notice>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-line bg-surface px-4 py-3 text-[0.76rem]">
        <span className="inline-flex items-center gap-1.5 text-ink-soft">
          <Server className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span className="text-muted-foreground">Backend</span>
          <span className="font-semibold text-ink-strong">
            {status?.name || "Serendipity"} {status?.version ? `v${status.version}` : ""}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink-soft">
          <Activity className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span className="text-muted-foreground">Environment</span>
          <span className="font-semibold text-ink-strong">
            {status?.environment || (loading ? "Loading…" : "Not reported")}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink-soft">
          <span className="text-muted-foreground">Status endpoint</span>
          <code className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[0.7rem] text-ink-soft">
            /api/status
          </code>
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <ServiceCard
          icon={Database}
          iconTint="bg-sage-soft text-sage-ink"
          name="OpenAlex"
          strap="Literature retrieval"
          badge={
            <ConfigBadge tone={openalexTone}>
              {openalexTone === "ok"
                ? "Ready"
                : openalexTone === "off"
                  ? "Unavailable"
                  : "Checking…"}
            </ConfigBadge>
          }
          description="Supplies real scholarly works, citation metadata and abstracts for investigations and the Research Library. No API key is required."
          rows={[
            {
              label: "Configured",
              value: !status ? "Pending" : openalex?.configured ? "Yes" : "No",
            },
            { label: "Requires key", value: openalex?.requires_key === false ? "No" : "Not reported" },
            {
              label: "Last check",
              value: checkResult
                ? "Reachable"
                : checkError
                  ? "Failed"
                  : checking
                    ? "Checking…"
                    : "Not run here",
            },
          ]}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCheck()}
            disabled={checking}
            className="w-full"
          >
            {checking ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Wifi className="size-3.5" aria-hidden="true" />
            )}
            {checking ? "Checking reachability…" : "Check OpenAlex reachability"}
          </Button>

          <div aria-live="polite" className="mt-2.5 min-h-[20px]">
            {checkResult && (
              <p className="flex items-start gap-1.5 text-[0.78rem] leading-relaxed text-green">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="font-semibold">Reachable</span>
                  {typeof checkResult.latency_ms === "number"
                    ? ` in ${Math.round(checkResult.latency_ms)} ms`
                    : ""}{" "}
                  <span className="text-ink-soft">
                    ({checkResult.status || "ok"} via backend).
                  </span>
                </span>
              </p>
            )}
            {checkError && (
              <p className="flex items-start gap-1.5 text-[0.78rem] leading-relaxed text-red" role="alert">
                <WifiOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="font-semibold">Check failed.</span> {checkError}
                </span>
              </p>
            )}
            {!checkResult && !checkError && !checking && (
              <p className="text-[0.74rem] leading-relaxed text-muted-foreground">
                Runs a live one-result query from the backend to api.openalex.org.
              </p>
            )}
          </div>
        </ServiceCard>

        <ServiceCard
          icon={Sparkles}
          iconTint="bg-olive-soft text-olive-strong"
          name="OpenRouter"
          strap="Hypotheses & critic"
          badge={
            <ConfigBadge tone={openrouterTone}>
              {openrouterTone === "ok"
                ? "Configured"
                : openrouterTone === "off"
                  ? "Not configured"
                  : "Checking…"}
            </ConfigBadge>
          }
          description="Powers cross-disciplinary synthesis, AI hypothesis generation and the critical evaluator. Without a working key, literature still loads but no hypotheses or critiques are produced."
          rows={[
            {
              label: "Configured",
              value: !status ? "Pending" : openrouter?.configured ? "Yes" : "No",
            },
            {
              label: "Active model",
              value: openrouter?.configured ? (
                <code className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[0.7rem] break-all">
                  {openrouter?.model || "Not reported"}
                </code>
              ) : (
                <span className="text-muted-foreground">None active</span>
              ),
            },
            { label: "Reachability probe", value: "Not provided" },
          ]}
        >
          <p className="text-[0.74rem] leading-relaxed text-muted-foreground">
            This page only reports configuration from the backend. It does not send a test prompt,
            so a configured model is not proof that OpenRouter is reachable right now.
          </p>
        </ServiceCard>

        <ServiceCard
          icon={ShieldCheck}
          iconTint="bg-surface-3 text-ink-soft"
          name="Sentry"
          strap="Backend error reporting"
          badge={
            <ConfigBadge tone={sentryTone}>
              {sentryTone === "ok"
                ? "Configured"
                : sentryTone === "off"
                  ? "Not configured"
                  : "Checking…"}
            </ConfigBadge>
          }
          description="When configured, the backend reports unhandled research-service errors to Sentry. This page only reports whether a DSN is present on the server."
          rows={[
            {
              label: "Configured",
              value: !status ? "Pending" : sentry?.configured ? "Yes" : "No",
            },
            { label: "Test event sent", value: "No" },
            { label: "Frontend errors", value: "Not reported" },
          ]}
        >
          <p className="text-[0.74rem] leading-relaxed text-muted-foreground">
            Sentry is for operational error visibility — it is not a research source and does not
            affect hypotheses, evaluations or saved data.
          </p>
        </ServiceCard>
      </div>

      <section className="mt-9">
        <SectionHeading
          eyebrow="Backend configuration"
          title="Request limits"
          description="Values reported by /api/status and enforced by the backend when requests arrive."
        />
        <div className="grid gap-2.5 sm:grid-cols-3">
          <MetricTile
            label="Research question"
            value={
              limits ? `${limits.question_min}–${limits.question_max}` : loading ? "…" : "—"
            }
            hint="Characters after trimming, enforced in Discover before submit"
          />
          <MetricTile
            label="Works per investigation"
            value={limits ? `${limits.limit_min}–${limits.limit_max}` : loading ? "…" : "—"}
            hint="OpenAlex records requested for a research pass"
          />
          <MetricTile
            label="Library search"
            value="2–300 chars"
            hint="Limit 1–20 works per live OpenAlex lookup"
          />
        </div>
      </section>

      <section className="mt-8">
        <Notice tone="neutral" title="What this page does and does not verify" icon={AlertTriangle}>
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              Configuration flags and limits come from the backend&apos;s live <code>/api/status</code>{" "}
              response at the time you loaded or refreshed this page.
            </li>
            <li>
              Only OpenAlex has an on-demand live reachability check (
              <code>/api/sources/check</code>). OpenRouter and Sentry reachability are not tested
              here, and browser-side telemetry is not configured.
            </li>
            <li>
              No keys, tokens or DSNs are exposed to the frontend; failures fall back to honest
              error or skipped states in investigations rather than invented results.
            </li>
          </ul>
        </Notice>
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/discover">Back to Discover</Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/library">Search OpenAlex in the Library</Link>
        </Button>
      </div>
    </div>
  );
}
