import { BookOpen, ExternalLink, GitBranch, ShieldCheck } from "lucide-react";
import { useMemo } from "react";
import {
  asText,
  formatDate,
  formatDuration,
  formatNumber,
  getConfidenceMeta,
  getVerdictMeta,
  pairEvaluations,
  paperAuthors,
  sourceLinks,
  toStringList,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Investigation } from "@/types";

interface ResearchReaderProps {
  investigation: Investigation;
}

export function ResearchReader({ investigation }: ResearchReaderProps) {
  const paired = useMemo(() => pairEvaluations(investigation), [investigation]);
  const papers = investigation.research ?? [];

  return (
    <div className="pretty-scroll h-full w-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-[1280px] space-y-5">
        {/* Briefing Header */}
        <header className="rounded-[4px] border border-line bg-surface p-5">
          <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
            <span className="size-2 rounded-full bg-[#2b5945]" />
            <span>INTELLIGENCE DOSSIER</span>
            <span>·</span>
            <span>{formatDate(investigation.startedAt || investigation.createdAt, { time: true })}</span>
            {investigation.durationMs != null && (
              <>
                <span>·</span>
                <span>{formatDuration(investigation.durationMs)}</span>
              </>
            )}
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-ink-strong sm:text-2xl">
            {investigation.question}
          </h1>
        </header>

        {/* Split-Pane Dossier: Hypotheses/Audit Left, Primary Corpus Right */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* Left: Hypotheses & Critic Audits */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-ink-strong uppercase">
              <GitBranch className="size-3.5 text-[#2b5945]" aria-hidden="true" />
              <span>/0.1 Synthesized Hypotheses &amp; Audits ({paired.length})</span>
            </div>

            {paired.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-line bg-surface p-5 text-xs text-muted-foreground">
                No hypotheses synthesized yet.
              </div>
            ) : (
              paired.map((item, idx) => {
                const conn = item.connection;
                const ev = item.evaluation;
                const disciplines = toStringList(conn?.disciplines);
                const evidence = toStringList(conn?.supporting_evidence);
                const strengths = toStringList(ev?.strengths);
                const weaknesses = toStringList(ev?.weaknesses);
                const verdict = ev ? getVerdictMeta(ev.verdict) : null;
                const conf = ev ? getConfidenceMeta(ev.confidence) : null;

                return (
                  <article
                    key={idx}
                    className="rounded-[4px] border border-line bg-surface"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft bg-[#f7f7f7] px-4 py-2">
                      <span className="font-mono text-[11px] font-semibold text-ink-strong">
                        HYPOTHESIS_{String(idx + 1).padStart(2, "0")}
                      </span>
                      {verdict && conf && (
                        <div className="flex flex-wrap gap-1.5 font-mono">
                          <span
                            className={cn(
                              "rounded-[3px] border px-2 py-0.5 text-[10px] font-semibold uppercase",
                              verdict.badgeClass
                            )}
                          >
                            {verdict.label}
                          </span>
                          <span
                            className={cn(
                              "rounded-[3px] border px-2 py-0.5 text-[10px] font-semibold uppercase",
                              conf.badgeClass
                            )}
                          >
                            {conf.label}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      <h3 className="text-[15px] font-semibold text-ink-strong">{item.title}</h3>

                      {disciplines.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {disciplines.map((d) => (
                            <span
                              key={d}
                              className="rounded-[3px] border border-line bg-[#edf3f0] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#2b5945]"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      )}

                      {asText(conn?.explanation) && (
                        <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
                          {asText(conn?.explanation)}
                        </p>
                      )}

                      {evidence.length > 0 && (
                        <div className="mt-3 border-t border-line-soft pt-3">
                          <p className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                            SUPPORTING_EVIDENCE
                          </p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[13px] leading-relaxed text-ink-soft">
                            {evidence.map((point, i) => (
                              <li key={i}>{point}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {asText(conn?.how_to_test) && (
                        <p className="mt-3 rounded-[3px] border border-line-soft bg-[#f7f7f7] p-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                          <span className="font-mono text-[10.5px] font-semibold text-ink-strong uppercase">
                            TESTABLE_PREDICTION:{" "}
                          </span>
                          {asText(conn?.how_to_test)}
                        </p>
                      )}

                      {ev && (
                        <div className="mt-3.5 border-t border-line pt-3">
                          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-[#2b5945] uppercase">
                            <ShieldCheck className="size-3.5" aria-hidden="true" />
                            <span>CRITIC_AUDIT</span>
                          </div>
                          {asText(ev.summary) && (
                            <p className="text-[13px] leading-relaxed text-ink-soft">
                              {asText(ev.summary)}
                            </p>
                          )}
                          {(strengths.length > 0 || weaknesses.length > 0) && (
                            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                              {strengths.length > 0 && (
                                <div>
                                  <p className="font-mono text-[10px] font-semibold text-[#238551] uppercase">
                                    STRENGTHS
                                  </p>
                                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-soft">
                                    {strengths.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {weaknesses.length > 0 && (
                                <div>
                                  <p className="font-mono text-[10px] font-semibold text-[#cd4246] uppercase">
                                    GAPS_AND_RISKS
                                  </p>
                                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-soft">
                                    {weaknesses.map((w, i) => (
                                      <li key={i}>{w}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </section>

          {/* Right: Primary Literature Corpus */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-ink-strong uppercase">
              <BookOpen className="size-3.5 text-[#2b5945]" aria-hidden="true" />
              <span>/0.2 Primary Corpus ({papers.length})</span>
            </div>

            {papers.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-line bg-surface p-5 text-xs text-muted-foreground">
                No literature retrieved yet.
              </div>
            ) : (
              <div className="divide-y divide-line rounded-[4px] border border-line bg-surface">
                {papers.map((paper, idx) => {
                  const links = sourceLinks(paper);
                  return (
                    <div key={idx} className="p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono text-[10.5px] font-semibold text-[#2b5945]">
                          [{String(idx + 1).padStart(2, "0")}]
                        </span>
                        <div className="flex items-center gap-2">
                          {links.map((l) => (
                            <a
                              key={l.href}
                              href={l.href}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-ink-strong hover:underline"
                            >
                              {l.label}
                              <ExternalLink className="size-2.5" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      </div>
                      <h3 className="mt-1 text-[13.5px] leading-snug font-semibold text-ink-strong">
                        {asText(paper.title) || "Untitled work"}
                      </h3>
                      <p className="mt-1 font-mono text-[10.5px] text-muted-foreground">
                        {paperAuthors(paper) || "Unknown"} · {paper.year ?? "N/A"} · CIT:
                        {formatNumber(paper.citations)}
                      </p>
                      {asText(paper.abstract) && (
                        <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                          {asText(paper.abstract)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
