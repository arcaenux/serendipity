import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Composer } from "@/components/discover/Composer";
import { StatusPill } from "@/components/common/StatusPill";
import { formatRelative, truncate } from "@/lib/format";
import { useDocumentTitle, useWorkspace } from "@/lib/hooks";

export default function DiscoverPage() {
  useDocumentTitle("Briefing");
  const state = useWorkspace();
  const navigate = useNavigate();
  const recent = state.investigations.slice(0, 8);

  return (
    <div className="min-h-[calc(100vh-48px)] bg-canvas-grid px-5 py-8 sm:px-8 view-enter">
      <div className="mx-auto max-w-[1120px] rounded-xl border border-line bg-white p-5 shadow-[0_10px_36px_rgba(33,24,45,0.06)] sm:p-7">
        {/* Palantir Editorial / Operational Header */}
        <header className="mb-6 border-b border-line pb-5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            <span className="size-2 rounded-full bg-[#713db7]" aria-hidden="true" />
            <span>/0.1 Research Briefing</span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink-strong sm:text-[1.85rem]">
            Cross-disciplinary hypothesis intelligence.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-soft">
            Query OpenAlex literature, synthesize cross-domain connections, and stress-test each
            hypothesis through an adversarial critic pipeline.
          </p>
        </header>

        {/* Query Terminal */}
        <Composer />

        {/* System Architecture Index */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {[
            { idx: "/0.1", name: "CORPUS RETRIEVAL", desc: "Queries OpenAlex works, citations & abstracts" },
            { idx: "/0.2", name: "SYNTHESIS ENGINE", desc: "Maps non-obvious cross-disciplinary links" },
            { idx: "/0.3", name: "ADVERSARIAL CRITIC", desc: "Audits evidence, gaps & testable predictions" },
          ].map((item) => (
            <div
              key={item.idx}
              className="rounded-[4px] border border-line bg-surface px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-ink-strong">
                <span className="text-[#713db7]">{item.idx}</span>
                <span>{item.name}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Data-Dense Dossier Registry Table */}
        {recent.length > 0 && (
          <section className="mt-8">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <span className="text-[#713db7]">/0.2</span>
                <span>Dossier Registry ({state.investigations.length})</span>
              </div>
              <Link
                to="/investigations"
                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-ink-strong hover:underline"
              >
                VIEW ALL
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="overflow-x-auto rounded-[4px] border border-line bg-surface">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-[#f7f7f7] font-mono text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Research Question</th>
                    <th className="px-3.5 py-2.5 text-right">Corpus</th>
                    <th className="px-3.5 py-2.5 text-right">Leads</th>
                    <th className="px-3.5 py-2.5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {recent.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => navigate(`/investigation/${inv.id}`)}
                      className="cursor-pointer transition-colors hover:bg-[#f7f7f7]"
                    >
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <StatusPill status={inv.status} size="sm" />
                      </td>
                      <td className="max-w-[440px] px-3.5 py-2.5 font-medium text-ink-strong">
                        <span className="line-clamp-1">{truncate(inv.question, 96)}</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-soft tabular-nums">
                        {inv.research?.length ?? 0}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-soft tabular-nums">
                        {inv.discoveries?.connections?.length ?? 0}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {formatRelative(inv.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
