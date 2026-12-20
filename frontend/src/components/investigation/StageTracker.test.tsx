import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StageTracker } from "@/components/investigation/StageTracker";
import { makeStages } from "@/test/fixtures";

afterEach(() => {
  vi.useRealTimers();
});

describe("StageTracker", () => {
  it("shows a live elapsed clock only while the pass is running", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T10:00:00.000Z"));

    const stages = makeStages({
      question: "completed",
      literature: "in_progress",
    });
    render(
      <StageTracker
        stages={stages}
        status="running"
        startedAt="2026-12-19T10:00:00.000Z"
      />
    );

    expect(screen.getByLabelText("Question analysis: Completed")).toBeInTheDocument();
    expect(screen.getByLabelText("Literature exploration: In progress")).toBeInTheDocument();
    expect(screen.getByLabelText("Cross-disciplinary synthesis: Waiting")).toBeInTheDocument();
    expect(screen.getByText("0:00")).toBeInTheDocument();
    expect(screen.queryByText(/Completed in/)).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(screen.getByText("1:05")).toBeInTheDocument();
  });

  it("reports completed duration and honest failed/skipped states", () => {
    const stages = makeStages({
      question: "completed",
      literature: "completed",
      synthesis: "failed",
      hypotheses: "skipped",
      evaluation: "skipped",
    });
    render(
      <StageTracker stages={stages} status="completed" durationMs={65_000} />
    );

    expect(screen.getByText("Completed in 1m 5s")).toBeInTheDocument();
    expect(screen.getByLabelText("Literature exploration: Completed")).toBeInTheDocument();
    expect(screen.getByLabelText("Cross-disciplinary synthesis: Failed")).toBeInTheDocument();
    expect(screen.getByLabelText("Hypothesis generation: Skipped")).toBeInTheDocument();
    expect(screen.getByLabelText("Critical evaluation: Skipped")).toBeInTheDocument();
  });

  it("does not invent a finish time for failed or interrupted passes", () => {
    const stages = makeStages({
      question: "completed",
      literature: "in_progress",
    });
    const { rerender } = render(<StageTracker stages={stages} status="failed" />);
    expect(screen.getByText("Stopped before completion")).toBeInTheDocument();
    expect(screen.queryByText(/Elapsed/)).not.toBeInTheDocument();

    rerender(<StageTracker stages={stages} status="interrupted" />);
    expect(screen.getByText("Stopped before completion")).toBeInTheDocument();
  });

  it("falls back to waiting stages and counts completed steps when no duration exists", () => {
    const stages = makeStages({
      question: "completed",
      literature: "completed",
    }).slice(0, 2);
    render(<StageTracker stages={stages} status="completed" durationMs={null} />);

    expect(screen.getByText("2 of 5 stages completed")).toBeInTheDocument();
    expect(screen.getByLabelText("Cross-disciplinary synthesis: Waiting")).toBeInTheDocument();
    expect(screen.getByLabelText("Critical evaluation: Waiting")).toBeInTheDocument();
  });
});
