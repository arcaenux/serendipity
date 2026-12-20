import { pairEvaluations } from "@/lib/format";
import type {
  Connection,
  Evaluation,
  Investigation,
  Paper,
  Prefs,
  SavedDiscovery,
  SavedPaper,
  Stage,
  WorkspaceState,
} from "@/types";

export const STORAGE_KEY = "serendipity.v1";
export const HISTORY_LIMIT = 30;

export const STAGE_DEFS: Array<Pick<Stage, "id" | "label" | "description">> = [
  { id: "question", label: "Question analysis", description: "Prepare the research question for retrieval." },
  { id: "literature", label: "Literature exploration", description: "Retrieve academic works from OpenAlex." },
  { id: "synthesis", label: "Cross-disciplinary synthesis", description: "Look for non-obvious relationships across fields." },
  { id: "hypotheses", label: "Hypothesis generation", description: "Formulate testable hypotheses from the synthesis." },
  { id: "evaluation", label: "Critical evaluation", description: "Challenge the hypotheses against the evidence." },
];

export function initialStages(): Stage[] {
  return STAGE_DEFS.map((stage) => ({ ...stage, status: "waiting" as const, detail: "" }));
}

function freshState(): WorkspaceState {
  return {
    version: 1,
    investigations: [],
    saved: [],
    papers: [],
    prefs: { limit: 8, compact: false, reduceMotion: false },
    profile: { name: "" },
  };
}

function clone<T>(value: T): T {
  if (value == null) return value;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}

function clampLimit(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 8;
  return Math.max(3, Math.min(12, Math.round(number)));
}

function normalize(raw: unknown): WorkspaceState {
  const base = freshState();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Partial<WorkspaceState> & Record<string, unknown>;

  const investigations = Array.isArray(data.investigations)
    ? (data.investigations as Investigation[]).filter(
        (item) =>
          item &&
          typeof item === "object" &&
          typeof item.id === "string" &&
          typeof item.question === "string" &&
          typeof item.createdAt === "string"
      )
    : [];

  const saved = Array.isArray(data.saved)
    ? (data.saved as SavedDiscovery[]).filter(
        (item) => item && typeof item === "object" && typeof item.id === "string" && item.connection
      )
    : [];

  const papers = Array.isArray(data.papers)
    ? (data.papers as SavedPaper[]).filter(
        (item) => item && typeof item === "object" && typeof item.title === "string"
      )
    : [];

  const prefs = (data.prefs ?? {}) as Partial<Prefs>;
  const profile = (data.profile ?? {}) as { name?: unknown };

  return {
    version: 1,
    investigations: investigations.slice(0, HISTORY_LIMIT).map((inv) => ({
      ...inv,
      stages: Array.isArray(inv.stages) && inv.stages.length ? inv.stages : initialStages(),
      research: Array.isArray(inv.research) ? inv.research : [],
      warnings: Array.isArray(inv.warnings) ? inv.warnings : [],
      limit: clampLimit(inv.limit ?? 8),
    })),
    saved,
    papers,
    prefs: {
      limit: clampLimit(prefs.limit ?? base.prefs.limit),
      compact: Boolean(prefs.compact),
      reduceMotion: Boolean(prefs.reduceMotion),
    },
    profile: {
      name: typeof profile.name === "string" ? profile.name.slice(0, 60) : "",
    },
  };
}

function load(): WorkspaceState {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return freshState();
    return normalize(JSON.parse(text));
  } catch (error) {
    console.warn("Serendipity: could not read local workspace data.", error);
    return freshState();
  }
}

let state: WorkspaceState = load();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      console.error("Serendipity store listener error", error);
    }
  }
}

function write() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Serendipity: could not persist local workspace data.", error);
  }
}

function commit(updater: (current: WorkspaceState) => WorkspaceState) {
  const next = updater(state);
  if (next === state) return;
  state = next;
  write();
  emit();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getState(): WorkspaceState {
  return state;
}

export function newId(prefix = "id"): string {
  if (globalThis.crypto?.randomUUID) return `${prefix}_${globalThis.crypto.randomUUID()}`;
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

/* --- investigations --------------------------------------------------------- */

export function getInvestigation(id: string | undefined): Investigation | null {
  if (!id) return null;
  return state.investigations.find((item) => item.id === id) || null;
}

export function getInvestigationCounts() {
  const counts = { all: state.investigations.length, running: 0, completed: 0, failed: 0, interrupted: 0 };
  for (const inv of state.investigations) {
    if (inv.status in counts) counts[inv.status] += 1;
  }
  return counts;
}

export function createInvestigation(question: string, limit: number): Investigation {
  const now = new Date().toISOString();
  const investigation: Investigation = {
    id: newId("inv"),
    question: question.trim(),
    limit: clampLimit(limit ?? state.prefs.limit),
    createdAt: now,
    updatedAt: now,
    startedAt: now,
    status: "running",
    stages: initialStages(),
    research: [],
    researchCount: 0,
    discoveries: null,
    evaluation: null,
    warnings: [],
    durationMs: null,
    error: null,
  };
  commit((current) => ({
    ...current,
    investigations: [investigation, ...current.investigations].slice(0, HISTORY_LIMIT),
  }));
  return investigation;
}

type Patch = Partial<Omit<Investigation, "id">> | ((current: Investigation) => Partial<Investigation> | null);

export function updateInvestigation(id: string, patch: Patch): Investigation | null {
  const existing = state.investigations.find((item) => item.id === id);
  if (!existing) return null;
  const resolved = typeof patch === "function" ? patch(existing) : patch;
  if (!resolved) return existing;
  const updated: Investigation = {
    ...existing,
    ...resolved,
    id: existing.id,
    updatedAt: new Date().toISOString(),
  };
  commit((current) => ({
    ...current,
    investigations: current.investigations.map((item) => (item.id === id ? updated : item)),
  }));
  return updated;
}

export function markStaleInvestigations() {
  const hasRunning = state.investigations.some((item) => item.status === "running");
  if (!hasRunning) return;
  commit((current) => ({
    ...current,
    investigations: current.investigations.map((investigation) => {
      if (investigation.status !== "running") return investigation;
      return {
        ...investigation,
        status: "interrupted" as const,
        error: "This investigation was interrupted when the page was closed or reloaded.",
        stages: (investigation.stages || initialStages()).map((stage) =>
          stage.status === "in_progress" ? { ...stage, status: "failed" as const, detail: "Interrupted" } : stage
        ),
      };
    }),
  }));
}

export function deleteInvestigation(id: string) {
  if (!state.investigations.some((item) => item.id === id)) return;
  commit((current) => ({
    ...current,
    investigations: current.investigations.filter((item) => item.id !== id),
  }));
}

export function clearInvestigations() {
  if (!state.investigations.length) return;
  commit((current) => ({ ...current, investigations: [] }));
}

/* --- saved discoveries ------------------------------------------------------ */

export function savedId(investigationId: string, index: number): string {
  return `${investigationId}:${index}`;
}

export function isDiscoverySaved(investigationId: string, index: number): boolean {
  const id = savedId(investigationId, index);
  return state.saved.some((item) => item.id === id);
}

export function getSavedForInvestigation(investigationId: string): SavedDiscovery[] {
  return state.saved.filter((item) => item.investigationId === investigationId);
}

export function toggleSaveDiscovery(
  investigationId: string,
  index: number
): { saved: boolean; entry?: SavedDiscovery } | null {
  const id = savedId(investigationId, index);
  if (state.saved.some((item) => item.id === id)) {
    commit((current) => ({ ...current, saved: current.saved.filter((item) => item.id !== id) }));
    return { saved: false };
  }

  const investigation = getInvestigation(investigationId);
  const connection = investigation?.discoveries?.connections?.[index];
  if (!investigation || !connection) return null;

  const paired = pairEvaluations(investigation).find((item) => item.index === index);
  const entry: SavedDiscovery = {
    id,
    investigationId,
    index,
    question: investigation.question,
    connection: clone(connection) as Connection,
    evaluation: paired?.evaluation ? (clone(paired.evaluation) as Evaluation) : null,
    savedAt: new Date().toISOString(),
  };
  commit((current) => ({ ...current, saved: [entry, ...current.saved] }));
  return { saved: true, entry };
}

export function syncSavedWithInvestigation(investigation: Investigation | null | undefined) {
  if (!investigation) return;
  if (!state.saved.some((item) => item.investigationId === investigation.id)) return;

  const paired = pairEvaluations(investigation);
  let changed = false;
  const saved = state.saved.map((entry) => {
    if (entry.investigationId !== investigation.id) return entry;
    const match = paired.find((item) => item.index === entry.index);
    if (!match) return entry;
    const nextConnection = clone(match.connection) as Connection;
    const nextEvaluation = match.evaluation ? (clone(match.evaluation) as Evaluation) : null;
    const connectionChanged = JSON.stringify(entry.connection) !== JSON.stringify(nextConnection);
    const evaluationChanged = JSON.stringify(entry.evaluation) !== JSON.stringify(nextEvaluation);
    if (!connectionChanged && !evaluationChanged && entry.question === investigation.question) {
      return entry;
    }
    changed = true;
    return {
      ...entry,
      connection: nextConnection,
      evaluation: nextEvaluation,
      question: investigation.question,
    };
  });

  if (changed) commit((current) => ({ ...current, saved }));
}

export function removeSaved(id: string) {
  if (!state.saved.some((item) => item.id === id)) return;
  commit((current) => ({ ...current, saved: current.saved.filter((item) => item.id !== id) }));
}

export function clearSaved() {
  if (!state.saved.length) return;
  commit((current) => ({ ...current, saved: [] }));
}

/* --- saved papers ----------------------------------------------------------- */

export function paperKey(paper: Partial<Paper>): string {
  const doi =
    typeof paper?.doi === "string" && paper.doi.trim()
      ? paper.doi.trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "")
      : "";
  if (doi) return `doi:${doi}`;
  if (typeof paper?.source === "string" && paper.source.trim()) {
    return `source:${paper.source.trim().toLowerCase()}`;
  }
  return `title:${String(paper?.title || "").trim().toLowerCase()}|${paper?.year ?? ""}`;
}

export function isPaperSaved(paper: Partial<Paper>): boolean {
  const key = paperKey(paper);
  return state.papers.some((item) => (item.key || paperKey(item)) === key);
}

export function togglePaper(paper: Paper, context = ""): { saved: boolean } {
  const key = paperKey(paper);
  const existing = state.papers.some((item) => (item.key || paperKey(item)) === key);
  if (existing) {
    commit((current) => ({
      ...current,
      papers: current.papers.filter((item) => (item.key || paperKey(item)) !== key),
    }));
    return { saved: false };
  }

  const savedPaper: SavedPaper = {
    ...(clone(paper) as Paper),
    id: newId("paper"),
    key,
    savedAt: new Date().toISOString(),
    context: context.slice(0, 300),
  };
  commit((current) => ({ ...current, papers: [savedPaper, ...current.papers] }));
  return { saved: true };
}

export function removePaper(id: string) {
  if (!state.papers.some((item) => item.id === id)) return;
  commit((current) => ({ ...current, papers: current.papers.filter((item) => item.id !== id) }));
}

export function clearPapers() {
  if (!state.papers.length) return;
  commit((current) => ({ ...current, papers: [] }));
}

/* --- preferences & profile -------------------------------------------------- */

export function updatePrefs(partial: Partial<Prefs>) {
  commit((current) => {
    const next: Prefs = {
      ...current.prefs,
      ...partial,
      limit: clampLimit(partial.limit ?? current.prefs.limit),
      compact: Boolean(partial.compact ?? current.prefs.compact),
      reduceMotion: Boolean(partial.reduceMotion ?? current.prefs.reduceMotion),
    };
    if (
      next.limit === current.prefs.limit &&
      next.compact === current.prefs.compact &&
      next.reduceMotion === current.prefs.reduceMotion
    ) {
      return current;
    }
    return { ...current, prefs: next };
  });
}

export function setProfileName(name: string) {
  const clean = name.trim().slice(0, 60);
  if (clean === state.profile.name) return;
  commit((current) => ({ ...current, profile: { name: clean } }));
}

/* --- data portability ------------------------------------------------------- */

export function exportData(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: "Serendipity",
      ...state,
    },
    null,
    2
  );
}

export function getStorageSize(): number {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY) || "";
    return new Blob([text]).size;
  } catch {
    return 0;
  }
}

export function clearResearchData() {
  if (!state.investigations.length && !state.saved.length && !state.papers.length) return;
  commit((current) => ({ ...current, investigations: [], saved: [], papers: [] }));
}

export function resetAllData() {
  state = freshState();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

export function applyPrefsToDocument() {
  const root = document.documentElement;
  root.dataset.density = state.prefs.compact ? "compact" : "comfortable";
  root.dataset.motion = state.prefs.reduceMotion ? "reduced" : "full";
}

// Keep multiple open tabs in sync.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    state = load();
    applyPrefsToDocument();
    emit();
  });
}
