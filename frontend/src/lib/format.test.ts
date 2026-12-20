import { describe, expect, it } from "vitest";
import { findExplicitEvidenceLinks } from "@/components/investigation/ConnectionMap";
import {
  asText,
  countConnections,
  countEvaluations,
  doiUrl,
  formatDuration,
  formatElapsedClock,
  formatNumber,
  getConfidenceMeta,
  getDisciplines,
  getInvestigationStatusMeta,
  getVerdictMeta,
  humanize,
  pairEvaluations,
  paperAuthors,
  plainTextSummary,
  safeHttpUrl,
  sourceLinks,
  toStringList,
  truncate,
} from "@/lib/format";
import { makeConnection, makeEvaluation, makeInvestigation, makePaper } from "@/test/fixtures";

describe("text helpers", () => {
  it("coerces and trims safe text values", () => {
    expect(asText("  hello  ")).toBe("hello");
    expect(asText(42)).toBe("42");
    expect(asText(NaN)).toBe("");
    expect(asText({ text: "hidden" })).toBe("");
    expect(asText(null)).toBe("");
  });

  it("normalises string lists and object lists", () => {
    expect(
      toStringList([
        " one ",
        2,
        { title: "T" },
        { claim: "C" },
        { text: "X" },
        { other: "ignored" },
        null,
        "",
      ])
    ).toEqual(["one", "2", "T", "C", "X"]);
    expect(toStringList("single")).toEqual(["single"]);
    expect(toStringList(null)).toEqual([]);
  });

  it("humanizes identifiers and truncates with an ellipsis", () => {
    expect(humanize("needs_more_evidence")).toBe("Needs more evidence");
    expect(humanize("")).toBe("");
    expect(truncate("abcdefghi", 6)).toBe("abcde…");
    expect(truncate("short", 10)).toBe("short");
    expect(formatNumber(1234)).toBe((1234).toLocaleString());
    expect(formatNumber("nope")).toBe("0");
  });

  it("formats durations and elapsed clocks", () => {
    expect(formatDuration(null)).toBe("");
    expect(formatDuration(500)).toBe("under 1s");
    expect(formatDuration(12_000)).toBe("12s");
    expect(formatDuration(65_000)).toBe("1m 5s");
    expect(formatDuration(3_600_000 + 120_000)).toBe("1h 2m");
    expect(formatElapsedClock(65_000)).toBe("1:05");
    expect(formatElapsedClock(3_665_000)).toBe("1:01:05");
  });
});

describe("source links", () => {
  it("only accepts http(s) URLs", () => {
    expect(safeHttpUrl("https://openalex.org/W1")).toBe("https://openalex.org/W1");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,hi")).toBeNull();
    expect(safeHttpUrl("not a url")).toBeNull();
    expect(doiUrl("10.1234/abc.123")).toBe("https://doi.org/10.1234/abc.123");
    expect(doiUrl("https://doi.org/10.1234/abc.123")).toBe("https://doi.org/10.1234/abc.123");
    expect(doiUrl("")).toBeNull();
  });

  it("deduplicates DOI and OpenAlex links", () => {
    const links = sourceLinks(
      makePaper({
        doi: "10.1234/abc.123",
        source: "https://doi.org/10.1234/abc.123",
      })
    );
    expect(links).toEqual([{ href: "https://doi.org/10.1234/abc.123", label: "View DOI" }]);

    const both = sourceLinks(makePaper());
    expect(both.map((link) => link.label)).toEqual(["View DOI", "OpenAlex record"]);
    expect(both[1].href).toBe("https://openalex.org/W123");
  });

  it("formats author lists", () => {
    expect(paperAuthors(makePaper({ authors: [] }))).toBe("");
    expect(paperAuthors(makePaper({ authors: ["Ada", "Grace"] }))).toBe("Ada, Grace");
    expect(
      paperAuthors(makePaper({ authors: ["Ada", "Grace", "Alan", "Edsger"] }))
    ).toBe("Ada, Grace, Alan et al.");
  });
});

describe("evaluation pairing and metadata", () => {
  it("returns nothing for empty investigations", () => {
    expect(pairEvaluations(null)).toEqual([]);
    expect(
      pairEvaluations(
        makeInvestigation({
          discoveries: { status: "insufficient_research", connections: [] },
          evaluation: { status: "not_evaluated", evaluations: [] },
        })
      )
    ).toEqual([]);
  });

  it("pairs evaluations by hypothesis text before falling back to order", () => {
    const first = makeConnection({ hypothesis: "Hypothesis alpha", title: "Alpha" });
    const second = makeConnection({ hypothesis: "Hypothesis beta", title: "Beta" });
    const betaEval = makeEvaluation({ hypothesis: "Hypothesis beta", verdict: "weak" });
    const alphaEval = makeEvaluation({ hypothesis: "Hypothesis alpha", verdict: "promising" });
    const investigation = makeInvestigation({
      discoveries: { status: "completed", connections: [first, second] },
      evaluation: { status: "completed", evaluations: [betaEval, alphaEval] },
    });

    const paired = pairEvaluations(investigation);
    expect(paired).toHaveLength(2);
    expect(paired[0].title).toBe("Alpha");
    expect(paired[0].evaluation?.verdict).toBe("promising");
    expect(paired[1].title).toBe("Beta");
    expect(paired[1].evaluation?.verdict).toBe("weak");
    expect(paired.some((item) => item.extra)).toBe(false);
  });

  it("keeps unpaired evaluations as explicit extras", () => {
    const investigation = makeInvestigation({
      discoveries: { status: "completed", connections: [makeConnection({ hypothesis: "Only one" })] },
      evaluation: {
        status: "completed",
        evaluations: [
          makeEvaluation({ hypothesis: "Only one", verdict: "supported" }),
          makeEvaluation({
            hypothesis: "Orphan hypothesis",
            title: "Orphan critique title",
            verdict: "contradicted",
          }),
        ],
      },
    });
    const paired = pairEvaluations(investigation);
    expect(paired).toHaveLength(2);
    expect(paired[0].evaluation?.verdict).toBe("supported");
    expect(paired[1].connection).toBeNull();
    expect(paired[1].extra).toBe(true);
    expect(paired[1].title).toBe("Orphan critique title");
    expect(paired[1].index).toBe(1);
  });

  it("pairs by order when hypothesis text does not match", () => {
    const investigation = makeInvestigation({
      discoveries: {
        status: "completed",
        connections: [makeConnection({ hypothesis: "Connection one" })],
      },
      evaluation: {
        status: "completed",
        evaluations: [makeEvaluation({ hypothesis: "Paraphrased" })],
      },
    });
    const paired = pairEvaluations(investigation);
    expect(paired[0].evaluation?.hypothesis).toBe("Paraphrased");
    expect(paired[0].extra).toBeUndefined();
  });

  it("maps confidence and verdict values to honest labels", () => {
    expect(getConfidenceMeta("high")).toMatchObject({ level: "high", segments: 3 });
    expect(getConfidenceMeta("Moderate")).toMatchObject({ level: "moderate", segments: 2 });
    expect(getConfidenceMeta("medium")).toMatchObject({ level: "moderate" });
    expect(getConfidenceMeta("low")).toMatchObject({ level: "low", segments: 1 });
    expect(getConfidenceMeta(undefined)).toMatchObject({
      level: "unknown",
      segments: 0,
      label: "Confidence not rated",
    });

    expect(getVerdictMeta("supported").label).toBe("Supported");
    expect(getVerdictMeta("needs-more-evidence").label).toBe("Needs more evidence");
    expect(getVerdictMeta("needs_further_research").label).toBe("Needs further research");
    expect(getVerdictMeta("contradicted").label).toBe("Contradicted");
    expect(getVerdictMeta("custom verdict").label).toBe("Custom verdict");
    expect(getVerdictMeta("")).toMatchObject({ key: "unknown", label: "Unrated" });

    expect(getInvestigationStatusMeta("running")).toMatchObject({
      label: "In progress",
      pulse: true,
    });
    expect(getInvestigationStatusMeta("completed").label).toBe("Completed");
    expect(getInvestigationStatusMeta("failed").label).toBe("Failed");
    expect(getInvestigationStatusMeta("interrupted").label).toBe("Interrupted");
  });
});

describe("investigation summaries", () => {
  it("counts connections, evaluations and unique disciplines", () => {
    const investigation = makeInvestigation();
    expect(countConnections(investigation)).toBe(1);
    expect(countEvaluations(investigation)).toBe(1);
    expect(getDisciplines(investigation)).toEqual([
      "chronobiology",
      "cognitive psychology",
      "design research",
    ]);
    expect(countConnections(null)).toBe(0);
    expect(countEvaluations(undefined)).toBe(0);
  });

  it("builds a plain-text summary that labels AI output and caveats", () => {
    const investigation = makeInvestigation({
      warnings: ["1 of 1 retrieved works has no abstract."],
      durationMs: 12_000,
    });
    const summary = plainTextSummary(investigation);
    expect(summary).toContain("INVESTIGATION SUMMARY");
    expect(summary).toContain(investigation.question);
    expect(summary).toContain("Works retrieved from OpenAlex: 1");
    expect(summary).toContain("Chronobiology meets creative cognition");
    expect(summary).toContain("Assessment: Needs more evidence");
    expect(summary).toContain("CAVEATS");
    expect(summary).toContain("not scientific proof");
    expect(summary).toContain("12s");
    expect(summary).not.toContain("undefined");
  });

  it("notes when hypotheses are unevaluated", () => {
    const investigation = makeInvestigation({
      evaluation: { status: "not_evaluated", reason: "No critic configured." },
    });
    expect(plainTextSummary(investigation)).toContain("Assessment: not evaluated");
    expect(plainTextSummary(null)).toBe("");
  });
});

describe("explicit evidence link matching", () => {
  const paper = makePaper({
    title: "Circadian Rhythms and Creative Problem Solving: A Review",
    doi: "10.1234/abc.123",
  });

  it("links a hypothesis when evidence explicitly names the paper title", () => {
    const connections = [
      makeConnection({
        supporting_evidence: [
          "As shown in 'Circadian Rhythms and Creative Problem Solving: A Review', timing matters.",
        ],
      }),
    ];
    expect(findExplicitEvidenceLinks(connections, [paper])).toEqual([
      { hypothesisIndex: 0, paperIndex: 0, evidenceIndex: 0, matchedBy: "title" },
    ]);
  });

  it("links a hypothesis when evidence explicitly cites the DOI", () => {
    const connections = [
      makeConnection({
        supporting_evidence: ["See doi:10.1234/ABC.123 for the timing experiment."],
      }),
    ];
    expect(findExplicitEvidenceLinks(connections, [paper])).toEqual([
      { hypothesisIndex: 0, paperIndex: 0, evidenceIndex: 0, matchedBy: "doi" },
    ]);
  });

  it("does not invent links from overlapping keywords or short titles", () => {
    const connections = [
      makeConnection({
        supporting_evidence: [
          "Circadian rhythms and creative problem solving are both topics in this area, but this sentence names no work.",
        ],
      }),
    ];
    expect(findExplicitEvidenceLinks(connections, [paper])).toEqual([]);

    const shortPaper = makePaper({ title: "Short Work", doi: null });
    const citingShort = [
      makeConnection({ supporting_evidence: ["The study called Short Work is relevant."] }),
    ];
    expect(findExplicitEvidenceLinks(citingShort, [shortPaper])).toEqual([]);
  });

  it("deduplicates repeated evidence mentions of the same work", () => {
    const connections = [
      makeConnection({
        supporting_evidence: [
          "Circadian Rhythms and Creative Problem Solving: A Review supports this point.",
          "The review again: circadian rhythms and creative problem solving a review.",
        ],
      }),
    ];
    const links = findExplicitEvidenceLinks(connections, [paper]);
    expect(links).toHaveLength(1);
    expect(links[0].evidenceIndex).toBe(0);
  });

  it("uses real indices across multiple hypotheses and papers", () => {
    const secondPaper = makePaper({
      title: "Urban Soundscapes and Collective Attention",
      doi: "10.5555/urban.2",
    });
    const connections = [
      makeConnection({ supporting_evidence: ["No explicit citation here."] }),
      makeConnection({
        supporting_evidence: [
          "Urban Soundscapes and Collective Attention offers a parallel method.",
          "Circadian Rhythms and Creative Problem Solving: A Review provides the timing rationale.",
        ],
      }),
    ];
    const links = findExplicitEvidenceLinks(connections, [paper, secondPaper]);
    expect(links).toEqual([
      { hypothesisIndex: 1, paperIndex: 1, evidenceIndex: 0, matchedBy: "title" },
      { hypothesisIndex: 1, paperIndex: 0, evidenceIndex: 1, matchedBy: "title" },
    ]);
  });
});
