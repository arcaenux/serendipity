import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HISTORY_LIMIT,
  STAGE_DEFS,
  STORAGE_KEY,
  applyPrefsToDocument,
  clearInvestigations,
  clearPapers,
  clearResearchData,
  clearSaved,
  createInvestigation,
  deleteInvestigation,
  exportData,
  getInvestigation,
  getInvestigationCounts,
  getSavedForInvestigation,
  getState,
  getStorageSize,
  initialStages,
  isDiscoverySaved,
  isPaperSaved,
  markStaleInvestigations,
  paperKey,
  removePaper,
  removeSaved,
  resetAllData,
  savedId,
  setProfileName,
  subscribe,
  syncSavedWithInvestigation,
  togglePaper,
  toggleSaveDiscovery,
  updateInvestigation,
  updatePrefs,
} from "@/lib/store";
import { makeConnection, makeEvaluation, makePaper } from "@/test/fixtures";

beforeEach(() => {
  window.localStorage.clear();
  resetAllData();
  applyPrefsToDocument();
});

afterEach(() => {
  resetAllData();
  applyPrefsToDocument();
});

describe("investigation lifecycle", () => {
  it("starts with fresh waiting stages and default preferences", () => {
    expect(STAGE_DEFS.map((stage) => stage.id)).toEqual([
      "question",
      "literature",
      "synthesis",
      "hypotheses",
      "evaluation",
    ]);
    const stages = initialStages();
    expect(stages.every((stage) => stage.status === "waiting")).toBe(true);
    stages[0].status = "completed";
    expect(initialStages()[0].status).toBe("waiting");
    expect(getState().prefs).toEqual({ limit: 8, compact: false, reduceMotion: false });
    expect(getState().profile).toEqual({ name: "" });
  });

  it("creates trimmed running investigations newest-first and clamps limits", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    const first = createInvestigation("  How do fungi network?  ", 8);
    const second = createInvestigation("Another good question", 99);
    const third = createInvestigation("Third valid question", 1);
    const fourth = createInvestigation("Fourth question", Number.NaN);

    expect(first.question).toBe("How do fungi network?");
    expect(first.status).toBe("running");
    expect(first.stages.map((stage) => stage.status)).toEqual([
      "waiting",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ]);
    expect(second.limit).toBe(12);
    expect(third.limit).toBe(3);
    expect(fourth.limit).toBe(8);
    expect(getState().investigations.map((item) => item.id)).toEqual([
      fourth.id,
      third.id,
      second.id,
      first.id,
    ]);
    expect(listener).toHaveBeenCalledTimes(4);
    unsubscribe();
    const afterUnsubscribe = createInvestigation("After unsubscribe", 8);
    expect(listener).toHaveBeenCalledTimes(4);

    const persisted = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    expect(persisted.investigations[0].id).toBe(afterUnsubscribe.id);
    expect(persisted.investigations.map((item: { id: string }) => item.id)).toEqual([
      afterUnsubscribe.id,
      fourth.id,
      third.id,
      second.id,
      first.id,
    ]);
  });

  it("caps local history at the history limit", () => {
    for (let index = 0; index < HISTORY_LIMIT + 4; index += 1) {
      createInvestigation(`Research question number ${index}`, 8);
    }
    expect(getState().investigations).toHaveLength(HISTORY_LIMIT);
    expect(getState().investigations[0].question).toBe(
      `Research question number ${HISTORY_LIMIT + 3}`
    );
  });

  it("patches investigations and ignores unknown ids or null updaters", () => {
    const investigation = createInvestigation("A question worth testing", 8);
    expect(updateInvestigation("missing", { status: "completed" })).toBeNull();
    expect(
      updateInvestigation(investigation.id, () => null)?.status
    ).toBe("running");

    const updated = updateInvestigation(investigation.id, {
      status: "completed",
      durationMs: 4321,
      researchCount: 2,
    });
    expect(updated).toMatchObject({
      id: investigation.id,
      status: "completed",
      durationMs: 4321,
      researchCount: 2,
    });
    expect(getInvestigation(investigation.id)?.durationMs).toBe(4321);
    expect(getInvestigation("missing")).toBeNull();
    expect(getInvestigation(undefined)).toBeNull();
  });

  it("marks stale in-progress investigations as interrupted on reload", () => {
    const stale = createInvestigation("Interrupted by reload", 8);
    const finished = createInvestigation("Already done", 8);
    updateInvestigation(stale.id, (current) => ({
      stages: current.stages.map((stage, index) =>
        index === 1 ? { ...stage, status: "in_progress" as const } : stage
      ),
    }));
    updateInvestigation(finished.id, { status: "completed" });

    markStaleInvestigations();
    const staleAfter = getInvestigation(stale.id)!;
    expect(staleAfter.status).toBe("interrupted");
    expect(staleAfter.error).toContain("interrupted");
    expect(staleAfter.stages[1].status).toBe("failed");
    expect(staleAfter.stages[1].detail).toBe("Interrupted");
    expect(getInvestigation(finished.id)?.status).toBe("completed");
    expect(getInvestigationCounts()).toMatchObject({ all: 2, completed: 1 });
  });

  it("deletes one investigation or clears history", () => {
    const first = createInvestigation("First valid question", 8);
    const second = createInvestigation("Second valid question", 8);
    deleteInvestigation("missing");
    deleteInvestigation(first.id);
    expect(getState().investigations.map((item) => item.id)).toEqual([second.id]);
    clearInvestigations();
    expect(getState().investigations).toEqual([]);
    clearInvestigations();
    expect(getState().investigations).toEqual([]);
  });
});

describe("saved discoveries", () => {
  it("saves a snapshot of a connection and its paired evaluation, then toggles it off", () => {
    const investigation = createInvestigation("How do circadian rhythms shape ideas?", 8);
    expect(toggleSaveDiscovery(investigation.id, 0)).toBeNull();
    expect(toggleSaveDiscovery("missing", 0)).toBeNull();

    const connection = makeConnection();
    updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [connection] },
    });
    expect(isDiscoverySaved(investigation.id, 0)).toBe(false);

    const saved = toggleSaveDiscovery(investigation.id, 0);
    expect(saved?.saved).toBe(true);
    expect(saved?.entry).toMatchObject({
      id: savedId(investigation.id, 0),
      investigationId: investigation.id,
      index: 0,
      question: investigation.question,
      evaluation: null,
    });
    expect(saved?.entry?.connection.title).toBe(connection.title);
    expect(isDiscoverySaved(investigation.id, 0)).toBe(true);
    expect(getSavedForInvestigation(investigation.id)).toHaveLength(1);

    const removed = toggleSaveDiscovery(investigation.id, 0);
    expect(removed).toEqual({ saved: false });
    expect(getState().saved).toEqual([]);
  });

  it("syncs saved snapshots when the live investigation gains an evaluation", () => {
    const investigation = createInvestigation("How do circadian rhythms shape ideas?", 8);
    const connection = makeConnection();
    updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [connection] },
    });
    toggleSaveDiscovery(investigation.id, 0);

    const evaluation = makeEvaluation();
    const withEvaluation = updateInvestigation(investigation.id, {
      evaluation: { status: "completed", evaluations: [evaluation] },
    })!;
    syncSavedWithInvestigation(withEvaluation);

    expect(getState().saved[0].evaluation?.verdict).toBe("needs_more_evidence");
    expect(getState().saved[0].evaluation?.confidence).toBe("moderate");

    const nextConnection = makeConnection({ title: "Updated hypothesis title" });
    const updatedConnection = updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [nextConnection] },
    })!;
    syncSavedWithInvestigation(updatedConnection);
    expect(getState().saved[0].connection.title).toBe("Updated hypothesis title");
    expect(getState().saved[1]).toBeUndefined();
  });

  it("keeps snapshots independent after deleting the source investigation", () => {
    const investigation = createInvestigation("How do circadian rhythms shape ideas?", 8);
    updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [makeConnection()] },
    });
    toggleSaveDiscovery(investigation.id, 0);
    deleteInvestigation(investigation.id);
    expect(getState().investigations).toEqual([]);
    expect(getState().saved).toHaveLength(1);
    expect(getState().saved[0].question).toBe(investigation.question);
  });

  it("removes and clears saved discoveries", () => {
    const investigation = createInvestigation("How do circadian rhythms shape ideas?", 8);
    updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [makeConnection()] },
    });
    toggleSaveDiscovery(investigation.id, 0);
    syncSavedWithInvestigation(null);
    removeSaved("missing");
    removeSaved(getState().saved[0].id);
    expect(getState().saved).toEqual([]);

    toggleSaveDiscovery(investigation.id, 0);
    clearSaved();
    expect(getState().saved).toEqual([]);
    clearSaved();
  });
});

describe("saved papers and storage", () => {
  it("keys papers by normalised DOI, then source, then title and year", () => {
    expect(paperKey({ doi: "https://doi.org/10.1234/ABC " })).toBe("doi:10.1234/abc");
    expect(paperKey({ source: " https://openalex.org/W9 " })).toBe(
      "source:https://openalex.org/w9"
    );
    expect(paperKey({ title: " Open Work ", year: 2024 })).toBe("title:open work|2024");
  });

  it("toggles saved papers and keeps local metadata", () => {
    const paper = makePaper();
    expect(isPaperSaved(paper)).toBe(false);
    const saved = togglePaper(paper, "x".repeat(400));
    expect(saved.saved).toBe(true);
    expect(isPaperSaved(paper)).toBe(true);
    expect(isPaperSaved({ ...paper, doi: "https://doi.org/10.1234/ABC.123" })).toBe(true);
    const entry = getState().papers[0];
    expect(entry.id).toMatch(/^paper_/);
    expect(entry.key).toBe("doi:10.1234/abc.123");
    expect(entry.savedAt).toBeTruthy();
    expect(entry.context).toHaveLength(300);

    const again = togglePaper({ ...paper, title: "Variant title" });
    expect(again.saved).toBe(false);
    expect(getState().papers).toEqual([]);

    togglePaper(paper);
    removePaper("missing");
    removePaper(getState().papers[0].id);
    expect(getState().papers).toEqual([]);

    togglePaper(paper);
    clearPapers();
    expect(getState().papers).toEqual([]);
    clearPapers();
  });

  it("applies preferences to the document and clamps limits", () => {
    expect(document.documentElement.dataset.density).toBe("comfortable");
    expect(document.documentElement.dataset.motion).toBe("full");

    updatePrefs({ limit: 50, compact: true, reduceMotion: true });
    applyPrefsToDocument();
    expect(getState().prefs).toEqual({ limit: 12, compact: true, reduceMotion: true });
    expect(document.documentElement.dataset.density).toBe("compact");
    expect(document.documentElement.dataset.motion).toBe("reduced");

    updatePrefs({ limit: 1, compact: false, reduceMotion: false });
    applyPrefsToDocument();
    expect(getState().prefs).toEqual({ limit: 3, compact: false, reduceMotion: false });
    expect(document.documentElement.dataset.density).toBe("comfortable");
    expect(document.documentElement.dataset.motion).toBe("full");
  });

  it("stores, trims and truncates the local profile name", () => {
    setProfileName("  Mira Chen  ");
    expect(getState().profile.name).toBe("Mira Chen");
    setProfileName("x".repeat(80));
    expect(getState().profile.name).toHaveLength(60);
    setProfileName("   ");
    expect(getState().profile.name).toBe("");
  });

  it("exports workspace JSON without secrets and measures storage", () => {
    expect(getStorageSize()).toBe(0);
    const investigation = createInvestigation("How do circadian rhythms shape ideas?", 8);
    updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [makeConnection()] },
    });
    toggleSaveDiscovery(investigation.id, 0);
    togglePaper(makePaper(), "from literature");
    setProfileName("Mira");
    updatePrefs({ limit: 10, compact: true });
    applyPrefsToDocument();

    expect(getStorageSize()).toBeGreaterThan(0);
    const exported = JSON.parse(exportData());
    expect(exported).toMatchObject({
      app: "Serendipity",
      version: 1,
      profile: { name: "Mira" },
      prefs: { limit: 10, compact: true, reduceMotion: false },
    });
    expect(exported.exportedAt).toBeTruthy();
    expect(exported.investigations).toHaveLength(1);
    expect(exported.saved).toHaveLength(1);
    expect(exported.papers).toHaveLength(1);
    expect(JSON.stringify(exported).toLowerCase()).not.toContain("api_key");
  });

  it("clears research data while keeping preferences and profile", () => {
    const investigation = createInvestigation("How do circadian rhythms shape ideas?", 8);
    updateInvestigation(investigation.id, {
      discoveries: { status: "completed", connections: [makeConnection()] },
    });
    toggleSaveDiscovery(investigation.id, 0);
    togglePaper(makePaper());
    setProfileName("Mira");
    updatePrefs({ limit: 12, compact: true, reduceMotion: true });

    clearResearchData();
    expect(getState().investigations).toEqual([]);
    expect(getState().saved).toEqual([]);
    expect(getState().papers).toEqual([]);
    expect(getState().profile.name).toBe("Mira");
    expect(getState().prefs).toEqual({ limit: 12, compact: true, reduceMotion: true });
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}").investigations).toEqual(
      []
    );
    clearResearchData();
  });

  it("resets everything including preferences, profile and local storage", () => {
    createInvestigation("How do circadian rhythms shape ideas?", 8);
    setProfileName("Mira");
    updatePrefs({ limit: 12, compact: true, reduceMotion: true });
    resetAllData();

    expect(getState()).toMatchObject({
      version: 1,
      investigations: [],
      saved: [],
      papers: [],
      prefs: { limit: 8, compact: false, reduceMotion: false },
      profile: { name: "" },
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(getStorageSize()).toBe(0);
  });

  it("normalises corrupt or partial local storage safely", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not valid json");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    expect(getState().investigations).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });
});
