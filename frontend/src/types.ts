export type StageStatus = "waiting" | "in_progress" | "completed" | "failed" | "skipped";

export interface Stage {
  id: string;
  label: string;
  description?: string;
  status: StageStatus;
  detail?: string;
}

export interface Paper {
  title: string;
  year: number | null;
  doi: string | null;
  authors: string[];
  citations: number;
  abstract: string;
  source: string | null;
}

export interface Connection {
  title?: string;
  hypothesis?: string;
  explanation?: string;
  disciplines?: string[];
  supporting_evidence?: string[];
  why_interesting?: string;
  limitations?: string[];
  how_to_test?: string;
}

export interface Discoveries {
  status: string;
  connections: Connection[];
  message?: string;
  model?: string;
}

export interface Evaluation {
  hypothesis?: string;
  title?: string;
  summary?: string;
  strengths?: string[];
  weaknesses?: string[];
  contradictory_evidence?: string[];
  existing_research?: string[];
  confidence?: string;
  confidence_rationale?: string;
  verdict?: string;
  next_steps?: string[];
}

export interface EvaluationResult {
  status: string;
  evaluations?: Evaluation[];
  reason?: string;
  model?: string;
}

export type InvestigationStatus = "running" | "completed" | "failed" | "interrupted";

export type InvestigationTab =
  | "overview"
  | "literature"
  | "discoveries"
  | "evaluation"
  | "connections";

export interface Investigation {
  id: string;
  question: string;
  limit: number;
  createdAt: string;
  updatedAt: string;
  startedAt: string;
  status: InvestigationStatus;
  stages: Stage[];
  research: Paper[];
  researchCount: number;
  discoveries: Discoveries | null;
  evaluation: EvaluationResult | null;
  warnings: string[];
  durationMs: number | null;
  error: string | null;
}

export interface SavedDiscovery {
  id: string;
  investigationId: string;
  index: number;
  question: string;
  connection: Connection;
  evaluation: Evaluation | null;
  savedAt: string;
}

export interface SavedPaper extends Paper {
  id: string;
  key: string;
  savedAt: string;
  context: string;
}

export interface Prefs {
  limit: number;
  compact: boolean;
  reduceMotion: boolean;
}

export interface WorkspaceState {
  version: 1;
  investigations: Investigation[];
  saved: SavedDiscovery[];
  papers: SavedPaper[];
  prefs: Prefs;
  profile: { name: string };
}

export interface InvestigationResult {
  question: string;
  research_count: number;
  research: Paper[];
  discoveries: Discoveries;
  evaluation: EvaluationResult;
  status: string;
  warnings?: string[];
  started_at?: string;
  duration_ms?: number;
}

export interface ServiceInfo {
  name: string;
  configured: boolean;
  requires_key?: boolean;
  model?: string | null;
}

export interface ServiceStatus {
  name: string;
  version: string;
  environment: string;
  services: {
    openalex: ServiceInfo;
    openrouter: ServiceInfo;
    sentry: ServiceInfo;
  };
  limits: {
    question_min: number;
    question_max: number;
    limit_min: number;
    limit_max: number;
  };
}

export interface LibrarySearchResponse {
  query: string;
  count: number;
  results: Paper[];
}

export interface SourceCheckResponse {
  service: string;
  status: string;
  latency_ms: number;
}

/* --- Server-Sent Events ----------------------------------------------------- */

export interface StartedEvent {
  type: "started";
  question: string;
  limit: number;
  started_at: string;
  stages: Stage[];
}

export interface StageEvent {
  type: "stage";
  stage: Stage;
}

export interface ResearchEvent {
  type: "research";
  research: Paper[];
  count: number;
}

export interface DiscoveriesEvent {
  type: "discoveries";
  discoveries: Discoveries;
}

export interface EvaluationEvent {
  type: "evaluation";
  evaluation: EvaluationResult;
}

export interface CompletedEvent {
  type: "completed";
  result: InvestigationResult;
}

export interface ErrorEvent {
  type: "error";
  message: string;
}

export type InvestigationEvent =
  | StartedEvent
  | StageEvent
  | ResearchEvent
  | DiscoveriesEvent
  | EvaluationEvent
  | CompletedEvent
  | ErrorEvent;

/* --- Derived view helpers ---------------------------------------------------- */

export interface PairedEvaluation {
  index: number;
  connection: Connection | null;
  evaluation: Evaluation | null;
  title: string;
  extra?: boolean;
}
