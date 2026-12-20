import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  __apiInternals,
  apiUrl,
  checkOpenAlex,
  getStatus,
  investigateClassic,
  searchLibrary,
  streamInvestigation,
} from "@/lib/api";
import type { InvestigationEvent, ServiceStatus } from "@/types";

function jsonResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as unknown as Response;
}

function errorResponse(data: unknown, status: number): Response {
  return {
    ok: false,
    status,
    json: async () => data,
  } as unknown as Response;
}

function streamResponse(chunks: string[], readError?: unknown): Response {
  const encoder = new TextEncoder();
  const encoded = chunks.map((chunk) => encoder.encode(chunk));
  let index = 0;
  return {
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: async () => {
          if (readError) throw readError;
          if (index < encoded.length) {
            const value = encoded[index];
            index += 1;
            return { done: false, value };
          }
          return { done: true, value: undefined };
        },
      }),
    },
  } as unknown as Response;
}

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("api request helpers", () => {
  it("loads backend status", async () => {
    const status = {
      name: "Serendipity",
      version: "0.3.0",
      environment: "test",
      services: {
        openalex: { name: "OpenAlex", configured: true, requires_key: false },
        openrouter: { name: "OpenRouter", configured: true, model: "test/model" },
        sentry: { name: "Sentry", configured: false },
      },
      limits: { question_min: 5, question_max: 500, limit_min: 3, limit_max: 12 },
    } satisfies ServiceStatus;
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(status));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getStatus()).resolves.toEqual(status);
    expect(fetchMock).toHaveBeenCalledWith("/api/status", {});
  });

  it("passes encoded library search params, limit and abort signal", async () => {
    const payload = { query: "urban sound & attention", count: 1, results: [] };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(payload));
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    await expect(
      searchLibrary("urban sound & attention", 5, controller.signal)
    ).resolves.toEqual(payload);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url, "http://localhost");
    expect(parsed.pathname).toBe("/library/search");
    expect(parsed.searchParams.get("q")).toBe("urban sound & attention");
    expect(parsed.searchParams.get("limit")).toBe("5");
    expect(options).toEqual({ signal: controller.signal });
  });

  it("checks OpenAlex and posts classic investigations", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ service: "OpenAlex", status: "reachable", latency_ms: 120 })
      )
      .mockResolvedValueOnce(jsonResponse({ question: "A test question", status: "completed" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(checkOpenAlex()).resolves.toEqual({
      service: "OpenAlex",
      status: "reachable",
      latency_ms: 120,
    });
    await expect(investigateClassic("A test question", 6)).resolves.toEqual({
      question: "A test question",
      status: "completed",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/sources/check", {});
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/investigate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "A test question", limit: 6 }),
    });
  });

  it("surfaces backend validation detail and Pydantic error arrays", async () => {
    expect(__apiInternals.detailToMessage("Exact detail", "fallback")).toBe("Exact detail");
    expect(
      __apiInternals.detailToMessage([{ msg: "too short" }, { msg: "limit too high" }], "fallback")
    ).toBe("too short limit too high");
    expect(__apiInternals.detailToMessage([], "fallback")).toBe("fallback");

    const fetchMock = vi.fn().mockResolvedValueOnce(
      errorResponse({ detail: [{ msg: "String should have at least 5 characters" }] }, 422)
    );
    vi.stubGlobal("fetch", fetchMock);
    const error = await investigateClassic("tiny", 8).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      name: "ApiError",
      status: 422,
      message: "String should have at least 5 characters",
    });
  });

  it("uses a fallback message when the error body is unreadable", async () => {
    const response = {
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("not json");
      },
    } as unknown as Response;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    await expect(getStatus()).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      message: "The server responded with an error (502).",
    });
  });

  it("reports unreadable successful responses and network failures honestly", async () => {
    const badJson = {
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("not json");
      },
    } as unknown as Response;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(badJson));
    await expect(getStatus()).rejects.toMatchObject({
      message: "The server returned an unreadable response.",
      status: 200,
    });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(getStatus()).rejects.toMatchObject({
      status: 0,
      message: "Unable to reach the Serendipity backend. Check that the server is running.",
    });
  });

  it("rethrows abort errors from fetch without converting them", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortError()));
    await expect(getStatus()).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("streamInvestigation SSE parsing", () => {
  const started = {
    type: "started",
    question: "A research question?",
    limit: 8,
    started_at: "2026-12-19T00:00:00Z",
    stages: [],
  } satisfies InvestigationEvent;
  const stage = {
    type: "stage",
    stage: { id: "question", label: "Question analysis", status: "completed" },
  } satisfies InvestigationEvent;
  const completed = {
    type: "completed",
    result: {
      question: "A research question?",
      status: "completed",
      research_count: 0,
      research: [],
      discoveries: { status: "insufficient_research", connections: [] },
      evaluation: { status: "not_evaluated", evaluations: [] },
    },
  } satisfies InvestigationEvent;

  it("parses events across arbitrary chunk boundaries and CRLF framing", async () => {
    const raw =
      `event: started\r\ndata: ${JSON.stringify(started)}\r\n\r\n` +
      "event: stage\r\ndata: {broken json\n\n" +
      `event: stage\ndata: ${JSON.stringify(stage)}\n\n` +
      `event: completed\ndata: {"type":"completed",\ndata: "result":${JSON.stringify(
        completed.result
      )}}\n\n`;
    const chunks: string[] = [];
    for (let index = 0; index < raw.length; index += 7) {
      chunks.push(raw.slice(index, index + 7));
    }

    const fetchMock = vi.fn().mockResolvedValue(streamResponse(chunks));
    vi.stubGlobal("fetch", fetchMock);
    const received: InvestigationEvent[] = [];
    const controller = new AbortController();

    await streamInvestigation("A research question?", 8, (event) => received.push(event), {
      signal: controller.signal,
    });

    expect(received).toEqual([started, stage, completed]);
    expect(fetchMock).toHaveBeenCalledWith("/investigate/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ question: "A research question?", limit: 8 }),
      signal: controller.signal,
    });
  });

  it("handles a completed frame without a trailing blank line and ignores unknown shapes", async () => {
    const raw =
      `data: {"type":"stage","stage":{"id":"q","label":"Q","status":"completed"}}\n` +
      `data: {"not":"an event"}\n` +
      `data: ${JSON.stringify(completed)}`;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamResponse([raw])));
    const received: InvestigationEvent[] = [];

    await streamInvestigation("Question?", 8, (event) => received.push(event));
    expect(received.map((event) => event.type)).toEqual(["stage", "completed"]);
  });

  it("rejects with the backend error detail when the stream request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        errorResponse({ detail: "String should have at least 5 characters" }, 422)
      )
    );
    await expect(
      streamInvestigation("tiny", 8, () => {})
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 422,
      message: "String should have at least 5 characters",
    });
  });

  it("reports network failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(streamInvestigation("Question?", 8, () => {})).rejects.toMatchObject({
      status: 0,
      message: "Unable to reach the research service. Check that the backend is running and try again.",
    });
  });

  it("fails clearly when a successful response has no readable body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, body: null } as unknown as Response)
    );
    await expect(streamInvestigation("Question?", 8, () => {})).rejects.toMatchObject({
      message: "This browser could not open a streaming connection.",
      status: 0,
    });
  });

  it("wraps mid-stream read errors but preserves AbortError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(streamResponse([], new TypeError("socket closed")))
    );
    await expect(streamInvestigation("Question?", 8, () => {})).rejects.toMatchObject({
      status: 0,
      message:
        "The connection to the research service was interrupted before the investigation finished.",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(streamResponse([], abortError()))
    );
    await expect(streamInvestigation("Question?", 8, () => {})).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("uses VITE_API_BASE_URL when configured and strips trailing slashes", async () => {
    expect(apiUrl("/api/status")).toBe("/api/status");

    vi.stubEnv("VITE_API_BASE_URL", "https://backend.example.com/");
    expect(apiUrl("/api/status")).toBe("https://backend.example.com/api/status");
    expect(apiUrl("investigate/stream")).toBe("https://backend.example.com/investigate/stream");

    const fetchMock = vi.fn().mockResolvedValue(streamResponse(['data: {"type":"completed"}\n\n']));
    vi.stubGlobal("fetch", fetchMock);
    await streamInvestigation("Question?", 8, () => {});
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://backend.example.com/investigate/stream");
  });
});
