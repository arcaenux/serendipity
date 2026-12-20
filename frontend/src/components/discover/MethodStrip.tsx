import { GitMerge, Library, Lightbulb, Scale, Search, type LucideIcon } from "lucide-react";
import { STAGE_DEFS } from "@/lib/store";

const STAGE_VISUALS: Record<string, { icon: LucideIcon; tint: string }> = {
  question: { icon: Search, tint: "bg-sage-soft text-sage-ink" },
  literature: { icon: Library, tint: "bg-sage-soft text-sage-ink" },
  synthesis: { icon: GitMerge, tint: "bg-olive-soft text-olive-strong" },
  hypotheses: { icon: Lightbulb, tint: "bg-clay-soft text-clay" },
  evaluation: { icon: Scale, tint: "bg-green-soft text-green" },
};

export function MethodStrip() {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-5">
      {STAGE_DEFS.map((stage, index) => {
        const visual = STAGE_VISUALS[stage.id] ?? {
          icon: Search,
          tint: "bg-surface-3 text-ink-soft",
        };
        const Icon = visual.icon;
        return (
          <li
            key={stage.id}
            className="rounded-2xl border border-line bg-surface/75 p-4 transition-colors hover:border-line-strong hover:bg-surface"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex size-9 items-center justify-center rounded-xl ${visual.tint}`}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="font-serif text-[0.95rem] text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <h3 className="mt-3 text-[0.88rem] leading-snug font-semibold text-ink-strong">
              {stage.label}
            </h3>
            <p className="mt-1.5 text-[0.78rem] leading-relaxed text-ink-soft">
              {stage.description}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
