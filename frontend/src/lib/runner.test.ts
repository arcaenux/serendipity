import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InvestigationEvent, InvestigationResult } from "@/types";
import { makeConnection, makeEvaluation, makePaper, makeStages } from "@/test/fixtures";

vi.mock("@/lib/api", () => ({
  streamInvestigation: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    message: vi.fn(),
    info: vi.fn(),
  },
}));

import { streamInvestigation } from "@/lib/api";
import { setNavigator } from "@/lib/navigation";
import {
  abortInvestigation,
  beginInvestigation,
  isInvestigationActive,
  isInvestigationStreaming,
  rerunInvestigation,
} from "@/lib/runner";
import {
  getInvestigation,
  getState,
  isDiscoverySaved,
  resetAllData,
  toggleSaveDiscovery,
} from "@/lib/store";
import { toast } from "sonner";

const streamMock = vi.mocked(streamInvestigation);

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

interface StreamHarness {
  emit: (event: InvestigationEvent) => void;
  resolve: () => void;
  reject: (error: unknown) => void;
  signal: () => AbortSignal | undefined;
}

function installPendingStream(): StreamHarness {
  let emit!: (event: InvestigationEvent) => void;
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  let signal: AbortSignal | undefined;
  streamMock.mockImplementation((_question, _limit, onEvent, options = {}) => {
    emit = onEvent;
    signal = options.signal;
    return new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
      options.signal?.addEventListener("abort", () => rej(abortError()));
    });
  });
  return {
    emit: (event) => emit(event),
    resolve: () => resolve(),
    reject: (error) => reject(error),
    signal: () => signal,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  resetAllData();
  streamMock.mockReset();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.message).mockClear();
  vi.mocked(toast.warning).mockClear();
});

afterEach(() => {
  setNavigator(null);
  resetAllData();
});

describe("SSE investigation runner", () => {
  it("navigates immediately and builds a complete investigation from genuine events", async () => {
    const navigate = vi.fn();
    setNavigator(navigate);
    const harness = installPendingStream();

    const started = beginInvestigation("  How do circadian rhythms shape ideas?  ", 6);
    expect(navigate).toHaveBeenCalledWith(`/investigation/${started.id}`);
    expect(started.question).toBe("How do circadian rhythms shape ideas?");
    expect(started.limit).toBe(6);
    expect(isInvestigationActive(started.id)).toBe(true);
    expect(isInvestigationStreaming(started.id)).toBe(true);
    expect(streamMock).toHaveBeenCalledWith(
      "How do circadian rhythms shape ideas?",
      6,
      expect.any(Function),
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(getState().prefs.limit).toBe(6);

    harness.emit({
      type: "started",
      question: "How do circadian rhythms shape ideas?",
      limit: 6,
      started_at: "2026-12-19T10:00:00.000Z",
      stages: makeStages({ question: "in_progress" }),
    });
    harness.emit({
      type: "stage",
      stage: {
        id: "question",
        label: "Question analysis",
        status: "completed",
        detail: "Prepared the question.",
      },
    });
    harness.emit({
      type: "stage",
      stage: {
        id: "literature",
        label: "Literature exploration",
        status: "in_progress",
      },
    });

    const connection = makeConnection();
    harness.emit({ type: "research", research: [makePaper()], count: 1 });
    harness.emit({
      type: "discoveries",
      discoveries: { status: "completed", connections: [connection], model: "test/model" },
    });
    expect(getInvestigation(started.id)?.discoveries?.connections).toHaveLength(1);
    expect(toggleSaveDiscovery(started.id, 0)?.saved).toBe(true);
    expect(getState().saved[0].evaluation).toBeNull();

    const evaluation = makeEvaluation({ verdict: "promising" });
    harness.emit({
      type: "evaluation",
      evaluation: { status: "completed", evaluations: [evaluation], model: "test/critic" },
    });
    // Saving a discovery while streaming starts the local snapshot; the evaluation
    // is paired into that copy once the backend emits it.
    expect(isDiscoverySaved(started.id, 0)).toBe(true);
    expect(getState().saved[0].evaluation?.verdict).toBe("promising");

    const result: InvestigationResult = {
      question: "How do circadian rhythms shape ideas?",
      status: "completed",
      research: [makePaper()],
      research_count: 1,
      discoveries: { status: "completed", connections: [connection], model: "test/model" },
      evaluation: { status: "completed", evaluations: [evaluation], model: "test/critic" },
      warnings: ["1 of 1 retrieved works has no abstract."],
      started_at: "2026-12-19T10:00:00.000Z",
      duration_ms: 12_345,
    };
    harness.emit({ type: "completed", result });
    harness.resolve();

    await vi.waitFor(() => {
      expect(isInvestigationStreaming(started.id)).toBe(false);
      expect(isInvestigationActive(started.id)).toBe(false);
    });

    const finished = getInvestigation(started.id)!;
    expect(finished).toMatchObject({
      status: "completed",
      startedAt: "2026-12-19T10:00:00.000Z",
      researchCount: 1,
      durationMs: 12_345,
      warnings: ["1 of 1 retrieved works has no abstract."],
      error: null,
    });
    expect(finished.research).toHaveLength(1);
    expect(finished.discoveries?.connections[0].title).toBe(connection.title);
    expect(finished.evaluation?.evaluations?.[0].verdict).toBe("promising");
    expect(finished.stages.map((stage) => stage.status)).toEqual([
      "completed",
      "completed",
      "completed",
      "completed",
      "completed",
    ]);
    expect(finished.stages[0].detail).toBe("Prepared the question.");
    // Saved snapshot reflects the completed evidence pairing.
    expect(getState().saved[0].evaluation?.verdict).toBe("promising");
    expect(getState().saved[0].question).toBe(started.question);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(toast.success)).toHaveBeenCalled();
  });

  it("honestly marks stages failed or skipped when fewer results return", async () => {
    const navigate = vi.fn();
    setNavigator(navigate);
    const harness = installPendingStream();
    const started = beginInvestigation("What can fungi teach supply chains?", 8);

    harness.emit({ type: "research", research: [], count: 0 });
    harness.emit({
      type: "discoveries",
      discoveries: { status: "insufficient_research", connections: [] },
    });
    harness.emit({
      type: "evaluation",
      evaluation: { status: "not_evaluated", evaluations: [] },
    });
    harness.emit({
      type: "completed",
      result: {
        question: "What can fungi teach supply chains?",
        status: "insufficient_research",
        research: [],
        research_count: 0,
        discoveries: { status: "insufficient_research", connections: [] },
        evaluation: { status: "not_evaluated", evaluations: [] },
        warnings: ["No relevant works were returned."],
        duration_ms: 2300,
      },
    });
    harness.resolve();

    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));
    const finished = getInvestigation(started.id)!;
    expect(finished.status).toBe("completed");
    expect(finished.error).toBeNull();
    expect(finished.stages.map((stage) => stage.status)).toEqual([
      "completed",
      "skipped",
      "skipped",
      "skipped",
      "skipped",
    ]);
    expect(vi.mocked(toast.warning)).toHaveBeenCalled();
  });

  it("fails the investigation when the backend emits an error event", async () => {
    setNavigator(vi.fn());
    const harness = installPendingStream();
    const started = beginInvestigation("How do circadian rhythms shape ideas?", 8);
    harness.emit({
      type: "stage",
      stage: { id: "literature", label: "Literature exploration", status: "in_progress" },
    });
    harness.emit({ type: "error", message: "OpenAlex is unavailable right now." });
    harness.resolve();

    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));
    const failed = getInvestigation(started.id)!;
    expect(failed.status).toBe("failed");
    expect(failed.error).toBe("OpenAlex is unavailable right now.");
    expect(failed.stages[1].status).toBe("failed");
    expect(failed.stages[1].detail).toBe("OpenAlex is unavailable right now.");
    expect(vi.mocked(toast.error)).toHaveBeenCalled();
  });

  it("fails honestly if the connection closes before a terminal event", async () => {
    setNavigator(vi.fn());
    const harness = installPendingStream();
    const started = beginInvestigation("How do circadian rhythms shape ideas?", 8);
    harness.emit({ type: "research", research: [makePaper()], count: 1 });
    harness.resolve();

    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));
    const failed = getInvestigation(started.id)!;
    expect(failed.status).toBe("failed");
    expect(failed.error).toContain("closed before the investigation finished");
    expect(failed.research).toHaveLength(1);
  });

  it("turns thrown stream errors into a failed state without hiding the message", async () => {
    setNavigator(vi.fn());
    const harness = installPendingStream();
    const started = beginInvestigation("How do circadian rhythms shape ideas?", 8);
    harness.reject(new Error("The research stream was interrupted."));

    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));
    const failed = getInvestigation(started.id)!;
    expect(failed.status).toBe("failed");
    expect(failed.error).toBe("The research stream was interrupted.");
  });

  it("aborts only the active browser request and marks the pass interrupted", async () => {
    setNavigator(vi.fn());
    const harness = installPendingStream();
    const started = beginInvestigation("How do circadian rhythms shape ideas?", 8);
    harness.emit({
      type: "stage",
      stage: { id: "literature", label: "Literature exploration", status: "in_progress" },
    });

    expect(abortInvestigation("missing-id")).toBe(false);
    expect(abortInvestigation(started.id)).toBe(true);
    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));

    expect(harness.signal()?.aborted).toBe(true);
    expect(isInvestigationStreaming(started.id)).toBe(false);
    const interrupted = getInvestigation(started.id)!;
    expect(interrupted.status).toBe("interrupted");
    expect(interrupted.error).toContain("Stopped by you");
    expect(interrupted.stages[1].status).toBe("failed");
    expect(interrupted.stages[1].detail).toBe("Stopped by you");
    expect(vi.mocked(toast.message)).toHaveBeenCalledWith(
      "Investigation stopped",
      expect.any(Object)
    );
  });

  it("ignores late events after an abort and supports reruns with fresh ids", async () => {
    setNavigator(vi.fn());
    const harness = installPendingStream();
    const started = beginInvestigation("How do circadian rhythms shape ideas?", 8);
    harness.emit({
      type: "discoveries",
      discoveries: { status: "completed", connections: [makeConnection()] },
    });
    abortInvestigation(started.id);
    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));
    harness.emit({ type: "research", research: [makePaper()], count: 1 });
    expect(getInvestigation(started.id)?.research).toEqual([]);

    const rerun = rerunInvestigation({ question: started.question, limit: 6 });
    expect(rerun.id).not.toBe(started.id);
    expect(rerun.limit).toBe(6);
    expect(getState().investigations).toHaveLength(2);
    abortInvestigation(rerun.id);
    await vi.waitFor(() => expect(isInvestigationActive(rerun.id)).toBe(false));
  });

  it("reports a failed start when streamInvestigation throws synchronously", async () => {
    setNavigator(vi.fn());
    streamMock.mockImplementation(() => {
      throw new Error("Unexpected startup failure");
    });
    const started = beginInvestigation("How do circadian rhythms shape ideas?", 8);
    await vi.waitFor(() => expect(isInvestigationActive(started.id)).toBe(false));
    expect(getInvestigation(started.id)).toMatchObject({
      status: "failed",
      error: "Unexpected startup failure",
    });
  });
});
