import { toast } from "sonner";
import { streamInvestigation } from "@/lib/api";
import { isAbortError } from "@/lib/download";
import { formatDuration, truncate } from "@/lib/format";
import { navigateTo } from "@/lib/navigation";
import {
  STAGE_DEFS,
  createInvestigation,
  getInvestigation,
  syncSavedWithInvestigation,
  updateInvestigation,
  updatePrefs,
} from "@/lib/store";
import type {
  Discoveries,
  EvaluationResult,
  Investigation,
  InvestigationEvent,
  InvestigationResult,
  Stage,
  StageStatus,
} from "@/types";

const activeStreams = new Map<string, AbortController>();

const STAGE_STATUSES: StageStatus[] = ["waiting", "in_progress", "completed", "failed", "skipped"];

function normalizeStage(raw: Partial<Stage>): Stage | null {
  if (!raw || typeof raw.id !== "string") return null;
  const def = STAGE_DEFS.find((item) => item.id === raw.id);
  const status = STAGE_STATUSES.includes(raw.status as StageStatus)
    ? (raw.status as StageStatus)
    : "waiting";
  return {
    id: raw.id,
    label: typeof raw.label === "string" && raw.label ? raw.label : def?.label ?? raw.id,
    description:
      typeof raw.description === "string" && raw.description
        ? raw.description
        : def?.description ?? "",
    status,
    detail: typeof raw.detail === "string" ? raw.detail : "",
  };
}

function mergeStageList(current: Stage[], incoming: unknown): Stage[] {
  if (!Array.isArray(incoming) || !incoming.length) return current;
  const normalized = incoming
    .map((item) => normalizeStage(item as Partial<Stage>))
    .filter((item): item is Stage => item !== null);
  if (!normalized.length) return current;

  const merged = [...current];
  for (const stage of normalized) {
    const index = merged.findIndex((item) => item.id === stage.id);
    if (index === -1) merged.push(stage);
    else merged[index] = { ...merged[index], ...stage };
  }
  return merged;
}

function finalizeStages(current: Stage[], result: InvestigationResult): Stage[] {
  const researchCount = result.research?.length ?? result.research_count ?? 0;
  const connections = result.discoveries?.connections?.length ?? 0;
  const evaluations = result.evaluation?.evaluations?.length ?? 0;

  const statusFor = (stage: Stage): StageStatus => {
    if (stage.status !== "waiting" && stage.status !== "in_progress") return stage.status;
    switch (stage.id) {
      case "question":
        return "completed";
      case "literature":
        return researchCount > 0 ? "completed" : "skipped";
      case "synthesis":
      case "hypotheses":
        if (connections > 0) return "completed";
        return result.discoveries?.status === "error" ? "failed" : "skipped";
      case "evaluation":
        if (evaluations > 0) return "completed";
        return result.evaluation?.status === "error" ? "failed" : "skipped";
      default:
        return "skipped";
    }
  };

  return current.map((stage) => {
    const next = statusFor(stage);
    return next === stage.status ? stage : { ...stage, status: next };
  });
}

function failInvestigation(id: string, message: string): void {
  updateInvestigation(id, (current) => {
    if (current.status !== "running") return null;
    return {
      status: "failed",
      error: message,
      stages: current.stages.map((stage) =>
        stage.status === "in_progress"
          ? { ...stage, status: "failed" as const, detail: message }
          : stage
      ),
    };
  });
}

function finalizeInvestigation(id: string, result: InvestigationResult): Investigation | null {
  const fallbackDiscoveries: Discoveries = { status: "error", connections: [] };
  const fallbackEvaluation: EvaluationResult = { status: "error", evaluations: [] };
  const research = Array.isArray(result.research) ? result.research : [];
  const warnings = Array.isArray(result.warnings) ? result.warnings.filter(Boolean) : [];

  const updated = updateInvestigation(id, (current) => ({
    status: "completed",
    error: null,
    question: typeof result.question === "string" && result.question ? result.question : current.question,
    limit: current.limit,
    startedAt: result.started_at || current.startedAt,
    stages: finalizeStages(current.stages.length ? current.stages : [], result),
    research,
    researchCount:
      typeof result.research_count === "number" ? result.research_count : research.length,
    discoveries: result.discoveries ?? fallbackDiscoveries,
    evaluation: result.evaluation ?? fallbackEvaluation,
    warnings,
    durationMs: typeof result.duration_ms === "number" ? result.duration_ms : current.durationMs,
  }));

  if (updated) syncSavedWithInvestigation(updated);
  return updated;
}

function handleEvent(id: string, event: InvestigationEvent): void {
  switch (event.type) {
    case "started": {
      updateInvestigation(id, (current) => ({
        startedAt: typeof event.started_at === "string" ? event.started_at : current.startedAt,
        question: typeof event.question === "string" && event.question ? event.question : current.question,
        limit: typeof event.limit === "number" ? event.limit : current.limit,
        stages: mergeStageList(current.stages, event.stages),
      }));
      break;
    }
    case "stage": {
      updateInvestigation(id, (current) => ({
        stages: mergeStageList(current.stages, [event.stage]),
      }));
      break;
    }
    case "research": {
      const research = Array.isArray(event.research) ? event.research : [];
      updateInvestigation(id, () => ({
        research,
        researchCount: typeof event.count === "number" ? event.count : research.length,
      }));
      break;
    }
    case "discoveries": {
      const updated = updateInvestigation(id, () => ({
        discoveries: event.discoveries ?? { status: "error", connections: [] },
      }));
      if (updated) syncSavedWithInvestigation(updated);
      break;
    }
    case "evaluation": {
      const updated = updateInvestigation(id, () => ({
        evaluation: event.evaluation ?? { status: "error", evaluations: [] },
      }));
      if (updated) syncSavedWithInvestigation(updated);
      break;
    }
    case "completed": {
      const updated = finalizeInvestigation(id, event.result);
      if (!updated) break;
      const connections = updated.discoveries?.connections?.length ?? 0;
      const evaluations = updated.evaluation?.evaluations?.length ?? 0;
      const duration = updated.durationMs != null ? ` · ${formatDuration(updated.durationMs)}` : "";

      if (connections > 0) {
        toast.success("Investigation complete", {
          description: `${connections} ${connections === 1 ? "hypothesis" : "hypotheses"} · ${evaluations} ${evaluations === 1 ? "evaluation" : "evaluations"}${duration}`,
        });
        if (evaluations === 0) {
          toast.warning("Critical evaluation unavailable", {
            description: truncate(
              updated.evaluation?.reason || "The evaluator did not return an assessment.",
              140
            ),
          });
        }
      } else {
        toast.warning("Investigation finished without hypotheses", {
          description: truncate(
            updated.discoveries?.message ||
              updated.evaluation?.reason ||
              "No unexpected connections were generated from the retrieved literature.",
            140
          ),
        });
      }
      if (updated.warnings.length) {
        toast.warning(
          `${updated.warnings.length} ${updated.warnings.length === 1 ? "caveat" : "caveats"} to review`,
          { description: truncate(updated.warnings[0], 140) }
        );
      }
      break;
    }
    case "error": {
      const message = typeof event.message === "string" && event.message ? event.message : "The investigation failed.";
      failInvestigation(id, message);
      toast.error("Investigation failed", { description: truncate(message, 140) });
      break;
    }
  }
}

async function startStream(id: string, question: string, limit: number): Promise<void> {
  const controller = new AbortController();
  activeStreams.set(id, controller);
  let settled = false;

  const stillRunning = () => getInvestigation(id)?.status === "running";

  try {
    await streamInvestigation(
      question,
      limit,
      (event) => {
        if (event.type === "completed" || event.type === "error") settled = true;
        if (!stillRunning()) return;
        handleEvent(id, event);
      },
      { signal: controller.signal }
    );

    if (!settled && stillRunning()) {
      const message = "The research stream closed before the investigation finished.";
      failInvestigation(id, message);
      toast.error("Investigation did not finish", {
        description: "The connection closed before a final result arrived.",
      });
    }
  } catch (error) {
    if (isAbortError(error)) {
      if (stillRunning()) {
        updateInvestigation(id, (current) =>
          current.status !== "running"
            ? null
            : {
                status: "interrupted",
                error: "Stopped by you before the investigation finished.",
                stages: current.stages.map((stage) =>
                  stage.status === "in_progress"
                    ? { ...stage, status: "failed" as const, detail: "Stopped by you" }
                    : stage
                ),
              }
        );
      }
      toast.message("Investigation stopped", {
        description: "Partial results remain in your local history.",
      });
    } else if (stillRunning()) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "The investigation could not be completed.";
      failInvestigation(id, message);
      toast.error("Investigation failed", { description: truncate(message, 140) });
    }
  } finally {
    if (activeStreams.get(id) === controller) activeStreams.delete(id);
  }
}

/** Create a local investigation, open its workspace, and start the real SSE run. */
export function beginInvestigation(question: string, limit: number): Investigation {
  const clean = question.trim();
  const safeLimit = Math.max(3, Math.min(12, Math.round(Number(limit) || 8)));
  updatePrefs({ limit: safeLimit });
  const investigation = createInvestigation(clean, safeLimit);
  navigateTo(`/investigation/${investigation.id}`);
  void startStream(investigation.id, clean, safeLimit);
  return investigation;
}

export function rerunInvestigation(investigation: Pick<Investigation, "question" | "limit">): Investigation {
  return beginInvestigation(investigation.question, investigation.limit);
}

export function abortInvestigation(id: string): boolean {
  const controller = activeStreams.get(id);
  if (!controller) return false;
  controller.abort();
  return true;
}

export function isInvestigationStreaming(id: string | undefined): boolean {
  return Boolean(id && activeStreams.has(id));
}

/** True while an investigation's browser stream is still active. */
export function isInvestigationActive(id: string | undefined): boolean {
  return isInvestigationStreaming(id);
}
