import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConnectionMap } from "@/components/investigation/ConnectionMap";
import { makeConnection, makeEvaluation, makeInvestigation, makePaper } from "@/test/fixtures";

function pathStrokes(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("svg path.connection-edge")).map(
    (path) => path.getAttribute("stroke") ?? ""
  );
}

describe("ConnectionMap", () => {
  it("draws an explicit evidence edge when evidence names the retrieved paper", () => {
    const investigation = makeInvestigation();
    const { container } = render(<ConnectionMap investigation={investigation} />);

    expect(screen.getByRole("img", { name: /Connection map for this investigation/i })).toBeInTheDocument();
    expect(screen.getByText("Explicit evidence mentions (1)")).toBeInTheDocument();
    expect(screen.getAllByText("Chronobiology meets creative cognition").length).toBeGreaterThan(0);
    expect(screen.getByText(/title match in evidence point 1/)).toBeInTheDocument();
    expect(screen.queryByText("No explicit evidence links found")).not.toBeInTheDocument();

    const strokes = pathStrokes(container);
    expect(strokes.filter((stroke) => stroke === "#a8873f")).toHaveLength(1);
    expect(strokes.filter((stroke) => stroke === "#3f7a58")).toHaveLength(1);
    expect(strokes).toHaveLength(2);
  });

  it("matches explicit DOI citations without title overlap", () => {
    const connection = makeConnection({
      supporting_evidence: ["The timing claim comes from doi:10.1234/ABC.123."],
    });
    const investigation = makeInvestigation({
      discoveries: { status: "completed", connections: [connection] },
      evaluation: { status: "not_evaluated", evaluations: [] },
    });
    const { container } = render(<ConnectionMap investigation={investigation} />);

    expect(screen.getByText("Explicit evidence mentions (1)")).toBeInTheDocument();
    expect(screen.getByText(/DOI match in evidence point 1/)).toBeInTheDocument();
    expect(pathStrokes(container)).toEqual(["#a8873f"]);
  });

  it("does not invent edges from keyword overlap", () => {
    const connection = makeConnection({
      supporting_evidence: [
        "Circadian rhythms and creative problem solving are broad themes, but this sentence cites no paper.",
      ],
    });
    const investigation = makeInvestigation({
      discoveries: { status: "completed", connections: [connection] },
      evaluation: {
        status: "completed",
        evaluations: [makeEvaluation({ hypothesis: connection.hypothesis })],
      },
    });
    const { container } = render(<ConnectionMap investigation={investigation} />);

    expect(screen.getByText("No explicit evidence links found")).toBeInTheDocument();
    expect(screen.queryByText(/Explicit evidence mentions/)).not.toBeInTheDocument();
    // Only the paired evaluation-to-hypothesis dashed edge remains.
    expect(pathStrokes(container)).toEqual(["#3f7a58"]);
  });

  it("renders honest placeholders when only some columns have data", () => {
    const investigation = makeInvestigation({
      research: [makePaper()],
      discoveries: { status: "insufficient_research", connections: [] },
      evaluation: {
        status: "not_evaluated",
        evaluations: [makeEvaluation({ hypothesis: "Orphan critique with no connection" })],
      },
    });
    const { container } = render(<ConnectionMap investigation={investigation} />);

    expect(screen.getByText("No hypotheses generated")).toBeInTheDocument();
    expect(screen.queryByText("No explicit evidence links found")).not.toBeInTheDocument();
    // An evaluation with no paired hypothesis gets no dashed line.
    expect(pathStrokes(container)).toEqual([]);
  });

  it("renders placeholders when a pass returned nothing at all", () => {
    const investigation = makeInvestigation({
      research: [],
      discoveries: { status: "insufficient_research", connections: [] },
      evaluation: { status: "not_evaluated", evaluations: [] },
    });
    const { container } = render(<ConnectionMap investigation={investigation} />);

    expect(screen.getByText("No works retrieved")).toBeInTheDocument();
    expect(screen.getByText("No hypotheses generated")).toBeInTheDocument();
    expect(screen.getByText("No evaluations returned")).toBeInTheDocument();
    expect(pathStrokes(container)).toEqual([]);
  });
});
