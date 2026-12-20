import type {
  Evaluation,
  Investigation,
  InvestigationStatus,
  PairedEvaluation,
  Paper,
  StageStatus,
} from "@/types";

export const EXAMPLE_QUESTIONS = [
  "How do circadian rhythms influence creative problem solving?",
  "What can urban soundscapes teach us about collective attention?",
  "How might fungal networks inform resilient supply chains?",
  "Can musical improvisation improve diagnostic reasoning in medicine?",
];

export const LIMIT_OPTIONS = [4, 6, 8, 10, 12];

/* --- text helpers ---------------------------------------------------------- */

export function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (typeof item === "number") return String(item);
        if (item && typeof item === "object") {
          const record = item as Record<string, unknown>;
          return asText(record.title) || asText(record.claim) || asText(record.text) || "";
        }
        return "";
      })
      .filter(Boolean);
  }
  const text = asText(value);
  return text ? [text] : [];
}

export function humanize(value: unknown): string {
  const text = asText(value);
  if (!text) return "";
  const spaced = text.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function truncate(text: unknown, max: number): string {
  const value = asText(text);
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function formatNumber(value: unknown): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return number.toLocaleString();
}

/* --- dates & durations ------------------------------------------------------ */

export function formatDate(value: string | null | undefined, options: { time?: boolean } = {}): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(options.time ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function formatRelative(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (abs < minute) return "just now";
  if (abs < hour) return formatter.format(Math.round(diff / minute), "minute");
  if (abs < day) return formatter.format(Math.round(diff / hour), "hour");
  if (abs < 30 * day) return formatter.format(Math.round(diff / day), "day");
  return formatDate(value);
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms == null) return "";
  const value = Number(ms);
  if (!Number.isFinite(value) || value < 0) return "";
  if (value < 1000) return "under 1s";
  const totalSeconds = Math.round(value / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function formatElapsedClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(Number(ms) / 1000) || 0);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hours = Math.floor(minutes / 60);
  if (hours > 0) {
    return `${hours}:${String(minutes % 60).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/* --- research sources ------------------------------------------------------- */

export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

export function doiUrl(doi: unknown): string | null {
  const text = asText(doi);
  if (!text) return null;
  const raw = text.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/\s+/g, "");
  if (!raw) return null;
  return safeHttpUrl(`https://doi.org/${encodeURI(raw)}`);
}

export function sourceLinks(paper: Paper): Array<{ href: string; label: string }> {
  const links: Array<{ href: string; label: string }> = [];
  const doi = doiUrl(paper?.doi);
  if (doi) links.push({ href: doi, label: "View DOI" });
  const source = safeHttpUrl(paper?.source);
  if (source && source !== doi) links.push({ href: source, label: "OpenAlex record" });
  return links;
}

export function paperAuthors(paper: Paper): string {
  const authors = Array.isArray(paper?.authors) ? paper.authors.filter(Boolean) : [];
  if (!authors.length) return "";
  if (authors.length <= 3) return authors.join(", ");
  return `${authors.slice(0, 3).join(", ")} et al.`;
}

/* --- evaluations ------------------------------------------------------------ */

function normalizeText(value: unknown): string {
  return asText(value).toLowerCase().replace(/\s+/g, " ");
}

export function pairEvaluations(investigation: Investigation | null | undefined): PairedEvaluation[] {
  const connections = Array.isArray(investigation?.discoveries?.connections)
    ? investigation!.discoveries!.connections
    : [];
  const evaluations = Array.isArray(investigation?.evaluation?.evaluations)
    ? investigation!.evaluation!.evaluations
    : [];

  if (!connections.length && !evaluations.length) return [];

  const used = new Set<number>();
  const paired: PairedEvaluation[] = connections.map((connection, index) => {
    const target = normalizeText(connection?.hypothesis);
    let matchIndex = evaluations.findIndex(
      (item, itemIndex) => !used.has(itemIndex) && target && normalizeText(item?.hypothesis) === target
    );
    if (matchIndex === -1) {
      if (index < evaluations.length && !used.has(index)) {
        matchIndex = index;
      } else {
        matchIndex = evaluations.findIndex((_, itemIndex) => !used.has(itemIndex));
      }
    }
    let evaluation: Evaluation | null = null;
    if (matchIndex !== -1) {
      used.add(matchIndex);
      evaluation = evaluations[matchIndex];
    }
    return {
      index,
      connection,
      evaluation,
      title: asText(connection?.title) || `Proposed connection ${index + 1}`,
    };
  });

  evaluations.forEach((evaluation, index) => {
    if (used.has(index)) return;
    paired.push({
      index: paired.length,
      connection: null,
      evaluation,
      title: asText(evaluation?.title) || `Evaluated hypothesis ${index + 1}`,
      extra: true,
    });
  });

  return paired;
}

export type ConfidenceLevel = "low" | "moderate" | "high" | "unknown";

export interface ConfidenceMeta {
  key: string;
  level: ConfidenceLevel;
  segments: number;
  label: string;
  badgeClass: string;
}

export function getConfidenceMeta(value: unknown): ConfidenceMeta {
  const key = asText(value).toLowerCase();
  if (key === "high") {
    return { key: "high", level: "high", segments: 3, label: "High confidence", badgeClass: "border-emerald-200 bg-green-soft text-green" };
  }
  if (key === "moderate" || key === "medium") {
    return { key: "moderate", level: "moderate", segments: 2, label: "Moderate confidence", badgeClass: "border-violet-200 bg-olive-soft text-olive-strong" };
  }
  if (key === "low") {
    return { key: "low", level: "low", segments: 1, label: "Low confidence", badgeClass: "border-amber-line bg-amber-soft text-amber" };
  }
  return { key: "unknown", level: "unknown", segments: 0, label: "Confidence not rated", badgeClass: "border-line bg-surface-3 text-ink-soft" };
}

export interface VerdictMeta {
  key: string;
  label: string;
  badgeClass: string;
}

export function getVerdictMeta(value: unknown): VerdictMeta {
  const raw = asText(value).toLowerCase();
  const key = raw.replace(/[\s-]+/g, "_");
  const map: Record<string, { label: string; badgeClass: string }> = {
    supported: { label: "Supported", badgeClass: "border-emerald-200 bg-green-soft text-green" },
    promising: { label: "Promising", badgeClass: "border-violet-200 bg-olive-soft text-olive-strong" },
    needs_more_evidence: { label: "Needs more evidence", badgeClass: "border-amber-line bg-amber-soft text-amber" },
    needs_further_research: { label: "Needs further research", badgeClass: "border-amber-line bg-amber-soft text-amber" },
    weak: { label: "Weak", badgeClass: "border-amber-line bg-amber-soft text-amber" },
    contradicted: { label: "Contradicted", badgeClass: "border-red-line bg-red-soft text-red" },
    inconclusive: { label: "Inconclusive", badgeClass: "border-line bg-surface-3 text-ink-soft" },
    not_rated: { label: "Unrated", badgeClass: "border-line bg-surface-3 text-ink-soft" },
  };
  const found = map[key];
  if (found) return { key, ...found };
  return {
    key: key || "unknown",
    label: asText(value) ? humanize(value) : "Unrated",
    badgeClass: "border-line bg-surface-3 text-ink-soft",
  };
}

export interface StatusMeta {
  key: string;
  label: string;
  dotClass: string;
  badgeClass: string;
  pulse?: boolean;
}

export function getInvestigationStatusMeta(status: InvestigationStatus | string): StatusMeta {
  switch (status) {
    case "running":
      return {
        key: "running",
        label: "In progress",
        dotClass: "bg-olive",
        badgeClass: "border-violet-200 bg-olive-soft text-olive-strong",
        pulse: true,
      };
    case "completed":
      return {
        key: "completed",
        label: "Completed",
        dotClass: "bg-green",
        badgeClass: "border-emerald-200 bg-green-soft text-green",
      };
    case "failed":
      return {
        key: "failed",
        label: "Failed",
        dotClass: "bg-red",
        badgeClass: "border-red-line bg-red-soft text-red",
      };
    case "interrupted":
      return {
        key: "interrupted",
        label: "Interrupted",
        dotClass: "bg-muted-2",
        badgeClass: "border-line bg-surface-3 text-ink-soft",
      };
    default:
      return {
        key: "unknown",
        label: humanize(status) || "Unknown",
        dotClass: "bg-muted-2",
        badgeClass: "border-line bg-surface-3 text-ink-soft",
      };
  }
}

export function getStageStatusLabel(status: StageStatus): string {
  switch (status) {
    case "in_progress":
      return "In progress";
    case "completed":
      return "Completed";
    case "failed":
      return "Failed";
    case "skipped":
      return "Skipped";
    default:
      return "Waiting";
  }
}

export function getDisciplines(investigation: Investigation | null | undefined): string[] {
  const connections = investigation?.discoveries?.connections || [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const connection of connections) {
    for (const discipline of toStringList(connection?.disciplines)) {
      const key = discipline.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(discipline);
      }
    }
  }
  return result;
}

export function countConnections(investigation: Investigation | null | undefined): number {
  return Array.isArray(investigation?.discoveries?.connections)
    ? investigation!.discoveries!.connections.length
    : 0;
}

export function countEvaluations(investigation: Investigation | null | undefined): number {
  return Array.isArray(investigation?.evaluation?.evaluations)
    ? investigation!.evaluation!.evaluations.length
    : 0;
}

/* --- summary export --------------------------------------------------------- */

export function plainTextSummary(investigation: Investigation | null | undefined): string {
  if (!investigation) return "";
  const lines: string[] = [];
  lines.push("SERENDIPITY — INVESTIGATION SUMMARY");
  lines.push("");
  lines.push(`Question: ${investigation.question}`);
  if (investigation.createdAt) {
    lines.push(`Started: ${formatDate(investigation.createdAt, { time: true })}`);
  }
  if (investigation.durationMs != null) {
    lines.push(`Duration: ${formatDuration(investigation.durationMs)}`);
  }
  lines.push(`Works retrieved from OpenAlex: ${investigation.research?.length || 0}`);
  lines.push("");

  const paired = pairEvaluations(investigation);
  if (paired.length) {
    lines.push("HYPOTHESES AND CRITICAL EVALUATION");
    paired.forEach((item, i) => {
      const connection = item.connection || {};
      lines.push(`${i + 1}. ${item.title}`);
      if (connection.hypothesis) lines.push(`Hypothesis: ${connection.hypothesis}`);
      if (connection.explanation) lines.push(`Explanation: ${connection.explanation}`);
      const disciplines = toStringList(connection.disciplines);
      if (disciplines.length) lines.push(`Disciplines: ${disciplines.join(", ")}`);
      const evidence = toStringList(connection.supporting_evidence);
      if (evidence.length) lines.push(`Supporting evidence: ${evidence.join(" | ")}`);
      const limitations = toStringList(connection.limitations);
      if (limitations.length) lines.push(`Limitations: ${limitations.join(" | ")}`);
      if (connection.how_to_test) lines.push(`How to test: ${connection.how_to_test}`);
      if (item.evaluation) {
        const confidence = getConfidenceMeta(item.evaluation.confidence);
        const verdict = getVerdictMeta(item.evaluation.verdict);
        lines.push(`Assessment: ${verdict.label} · ${confidence.label}`);
        if (item.evaluation.summary) lines.push(`Summary: ${item.evaluation.summary}`);
        const nextSteps = toStringList(item.evaluation.next_steps);
        if (nextSteps.length) lines.push(`Next steps: ${nextSteps.join(" ")}`);
      } else {
        lines.push("Assessment: not evaluated");
      }
      lines.push("");
    });
  } else if (investigation.research?.length) {
    lines.push("LITERATURE RETRIEVED");
    investigation.research.forEach((paper, i) => {
      lines.push(`${i + 1}. ${asText(paper.title) || "Untitled work"} (${paper.year ?? "n.d."})`);
    });
    lines.push("");
  }

  const warnings = Array.isArray(investigation.warnings) ? investigation.warnings : [];
  if (warnings.length) {
    lines.push("CAVEATS");
    warnings.forEach((warning) => lines.push(`- ${asText(warning)}`));
    lines.push("");
  }

  lines.push(
    "Note: Hypotheses are AI-generated and confidence ratings are qualitative model judgements, not scientific proof. Verify all claims against primary sources."
  );

  return lines.join("\n");
}
