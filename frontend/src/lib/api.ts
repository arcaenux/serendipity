import type {
  InvestigationEvent,
  InvestigationResult,
  LibrarySearchResponse,
  ServiceStatus,
  SourceCheckResponse,
} from "@/types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL;
  return typeof raw === "string" ? raw.trim().replace(/\/+$/, "") : "";
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

function detailToMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length) {
    const parts = detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          const msg = (item as { msg?: unknown }).msg;
          return typeof msg === "string" ? msg : null;
        }
        return null;
      })
      .filter(Boolean);
    if (parts.length) return parts.join(" ");
  }
  return fallback;
}

async function parseError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: unknown };
    return detailToMessage(data?.detail, fallback);
  } catch {
    return fallback;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), options);
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(
      "Unable to reach the Serendipity backend. Check that the server is running.",
      0
    );
  }

  if (!response.ok) {
    const fallback =
      response.status === 422
        ? "The request was not valid. Check the entered values."
        : `The server responded with an error (${response.status}).`;
    throw new ApiError(await parseError(response, fallback), response.status);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError("The server returned an unreadable response.", response.status);
  }
}

export function getStatus(): Promise<ServiceStatus> {
  return request<ServiceStatus>("/api/status");
}

export function searchLibrary(
  query: string,
  limit = 10,
  signal?: AbortSignal
): Promise<LibrarySearchResponse> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  return request<LibrarySearchResponse>(`/library/search?${params.toString()}`, { signal });
}

export function checkOpenAlex(): Promise<SourceCheckResponse> {
  return request<SourceCheckResponse>("/api/sources/check");
}

/** Legacy non-streaming investigation endpoint (kept for API consumers). */
export function investigateClassic(
  question: string,
  limit = 8
): Promise<InvestigationResult> {
  return request<InvestigationResult>("/investigate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, limit }),
  });
}

/**
 * POST an investigation to the streaming endpoint and parse Server-Sent Events
 * from the fetch body (EventSource does not support POST).
 */
export async function streamInvestigation(
  question: string,
  limit: number,
  onEvent: (event: InvestigationEvent) => void,
  options: { signal?: AbortSignal } = {}
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/investigate/stream"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ question, limit }),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(
      "Unable to reach the research service. Check that the backend is running and try again.",
      0
    );
  }

  if (!response.ok) {
    const fallback =
      response.status === 422
        ? "The research question must be between 5 and 500 characters."
        : `The research service responded with an error (${response.status}).`;
    throw new ApiError(await parseError(response, fallback), response.status);
  }

  if (!response.body) {
    throw new ApiError("This browser could not open a streaming connection.", 0);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let dataLines: string[] = [];

  const dispatch = () => {
    if (!dataLines.length) return;
    const raw = dataLines.join("\n");
    dataLines = [];
    try {
      const event = JSON.parse(raw) as InvestigationEvent;
      if (
        event &&
        typeof event === "object" &&
        ["started", "stage", "research", "discoveries", "evaluation", "completed", "error"].includes(event.type)
      ) {
        onEvent(event);
      }
    } catch {
      // Ignore a malformed frame and keep reading.
    }
  };

  const processLine = (line: string) => {
    const clean = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (clean === "") {
      dispatch();
    } else if (clean.startsWith("data:")) {
      const next = clean.slice(5).replace(/^ /, "");
      if (dataLines.length) {
        try {
          JSON.parse(dataLines.join("\n"));
          dispatch();
        } catch {
          // SSE permits multiline data; keep accumulating until it forms JSON.
        }
      }
      dataLines.push(next);
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newlineIndex = buffer.indexOf("\n");
      while (newlineIndex !== -1) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        processLine(line);
        newlineIndex = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer) {
      for (const line of buffer.split("\n")) processLine(line);
    }
    dispatch();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(
      "The connection to the research service was interrupted before the investigation finished.",
      0
    );
  }
}

/** Exposed for tests. */
export const __apiInternals = { detailToMessage };
