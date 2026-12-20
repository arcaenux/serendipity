import { initialStages } from "@/lib/store";
import type {
  Connection,
  Evaluation,
  Investigation,
  Paper,
  Stage,
  StageStatus,
} from "@/types";

export function makePaper(overrides: Partial<Paper> = {}): Paper {
  return {
    title: "Circadian Rhythms and Creative Problem Solving: A Review",
    year: 2022,
    doi: "10.1234/abc.123",
    authors: ["Ada Lovelace", "Grace Hopper"],
    citations: 42,
    abstract: "A review of circadian phase effects on divergent thinking tasks.",
    source: "https://openalex.org/W123",
    ...overrides,
  };
}

export function makeConnection(overrides: Partial<Connection> = {}): Connection {
  return {
    title: "Chronobiology meets creative cognition",
    hypothesis:
      "Scheduling open-ended problem solving near an individual's circadian peak increases the novelty of generated ideas.",
    explanation:
      "Circadian arousal may broaden associative search, which could raise idea novelty during divergent tasks.",
    disciplines: ["chronobiology", "cognitive psychology", "design research"],
    supporting_evidence: [
      "Circadian Rhythms and Creative Problem Solving: A Review reports phase-dependent differences in divergent thinking.",
    ],
    why_interesting:
      "It turns a timing detail into a testable design choice for workshops and research labs.",
    limitations: [
      "Laboratory novelty scores may not predict real-world creative output.",
      "Individual chronotypes vary widely.",
    ],
    how_to_test:
      "Randomise participants to peak versus off-peak sessions and score divergent-thinking outputs with masked raters.",
    ...overrides,
  };
}

export function makeEvaluation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    hypothesis:
      "Scheduling open-ended problem solving near an individual's circadian peak increases the novelty of generated ideas.",
    title: "Chronobiology meets creative cognition",
    summary:
      "The hypothesis is plausible but currently rests on a narrow laboratory literature.",
    strengths: ["Directly testable with a randomised design."],
    weaknesses: ["Novelty scoring is sensitive to rater training."],
    contradictory_evidence: ["Some studies find no phase effect under time pressure."],
    existing_research: ["Circadian Rhythms and Creative Problem Solving: A Review"],
    confidence: "moderate",
    confidence_rationale: "Limited but relevant evidence.",
    verdict: "needs_more_evidence",
    next_steps: ["Pre-register the novelty scoring rubric."],
    ...overrides,
  };
}

export function makeStages(
  statuses: Partial<Record<string, StageStatus>> = {},
  details: Partial<Record<string, string>> = {}
): Stage[] {
  return initialStages().map((stage) => ({
    ...stage,
    status: statuses[stage.id] ?? stage.status,
    detail: details[stage.id] ?? stage.detail,
  }));
}

export function makeInvestigation(overrides: Partial<Investigation> = {}): Investigation {
  const paper = makePaper();
  const connection = makeConnection();
  const evaluation = makeEvaluation();
  const base: Investigation = {
    id: "inv_test",
    question: "How do circadian rhythms influence creative problem solving?",
    limit: 8,
    createdAt: "2026-12-18T09:15:00.000Z",
    updatedAt: "2026-12-18T09:15:10.000Z",
    startedAt: "2026-12-18T09:15:00.000Z",
    status: "completed",
    stages: makeStages({
      question: "completed",
      literature: "completed",
      synthesis: "completed",
      hypotheses: "completed",
      evaluation: "completed",
    }),
    research: [paper],
    researchCount: 1,
    discoveries: {
      status: "completed",
      connections: [connection],
      model: "test/model",
    },
    evaluation: {
      status: "completed",
      evaluations: [evaluation],
      model: "test/critic",
    },
    warnings: [],
    durationMs: 10000,
    error: null,
  };
  return { ...base, ...overrides };
}
