---
title: "Building Serendipity: What Sentry Traces Revealed About My AI Research Agent"
published: false
description: "How I built an evidence-grounded cross-disciplinary research agent with FastAPI, OpenAlex, OpenRouter, and React—and what production Sentry traces revealed about latency, token usage, and SSE observability."
tags: sentrychallenge, ai, python, observability
cover_image: docs/images/serendipity-hero.jpg
---

<!--
  PUBLICATION NOTE FOR DEV.TO EDITOR:
  DEV.to cannot resolve relative repository paths (such as `docs/images/...`) when pasted directly into the editor.
  Before publishing:
  1. Upload each image from `docs/images/` (and your redacted Sentry dashboard screenshots) using the DEV.to editor's image uploader.
  2. Replace each relative image path (and the cover_image URL) with the hosted URL returned by DEV.to.
  3. Set `published: true` when ready to publish.
-->

## A. Introduction

Most AI research assistants behave like confident generalists: you ask a question, and they return a fluent synthesis that looks plausible—until you check the citations and realize half of them are fabricated or stitched together from surface-level keyword matches.

I built **Serendipity** (*An Engine for Unexpected Discovery*) to explore a different pattern. Instead of asking an LLM to answer from memory, Serendipity treats discovery as a structured, multi-stage pipeline:

1. **Retrieve real academic literature first** using the [OpenAlex Works API](https://openalex.org/).
2. **Synthesize cross-disciplinary connections** strictly from those retrieved works.
3. **Subject every proposed hypothesis to a separate adversarial critic stage** that audits supporting evidence, weaknesses, contradictory evidence, and confidence.

The hardest part of building an agent like this isn't writing the prompt—it's knowing what actually happens in production when a single user request triggers multiple external HTTP calls, two sequential LLM invocations, and a long-lived Server-Sent Events (SSE) stream. Without distributed tracing, a 19-second investigation looks like a single opaque HTTP request.

In this post, I'll walk through how Serendipity works, how I instrumented it with **Sentry Agent Tracing**, and what a real production trace (`de8ceecbabcd491ba25081bd05e2c55d`) revealed about where time, tokens, and money actually go.

---

## B. What Serendipity Does

Serendipity is an evidence-grounded research intelligence workbench. Rather than acting as an open-ended chatbot, it enforces a clear separation between **established literature** (retrieved from OpenAlex) and **AI-generated hypotheses** (synthesized and critiqued via OpenRouter).

When a user submits a research question in `/0.1 Briefing`, the backend streams five explicit stages to the React UI:

1. **Question analysis** — Validates the prompt (5–500 characters) and requested corpus limit (3–12 works).
2. **Literature exploration** — Queries OpenAlex for real papers, authors, publication years, DOIs, citation counts, and reconstructs abstracts from `abstract_inverted_index`.
3. **Cross-disciplinary synthesis** — Prompts an LLM to identify up to three non-obvious connections grounded strictly in the retrieved works.
4. **Hypothesis formulation** — Structures each connection with a falsifiable hypothesis, supporting evidence, limitations, and a concrete test.
5. **Critical evaluation** — Runs a separate, lower-temperature critic pass (`temperature=0.2` vs. `0.5`) to challenge each hypothesis and assign a qualitative verdict and confidence rating.

![Serendipity Briefing and Query Input interface](docs/images/application-home.png)
*The `/0.1 Briefing` workspace showing the query composer, OpenAlex work limit selector, and live backend connection indicator.*

Once the stream completes, the workspace renders the investigation as an interactive node pipeline (`01 Pipeline`) alongside a split-pane intelligence brief (`02 Dossier`), a tabular corpus view (`03 Corpus`), and a conservative evidence map (`04 Ontology`).

![Serendipity interactive agent pipeline canvas](docs/images/pipeline-canvas.png)
*The `01 Pipeline` canvas showing retrieved OpenAlex works (`DOC_01`–`DOC_04`) and synthesized cross-disciplinary leads (`HYP_01`–`HYP_03`).*

![Serendipity split-pane intelligence dossier view](docs/images/intelligence-dossier.png)
*The `02 Dossier` view pairing synthesized hypotheses and critic evaluations (left) with primary OpenAlex works and DOI links (right), plus explicit missing-abstract caveats.*

---

## C. Architecture

Serendipity is split into a **React + TypeScript** frontend (built with Vite, Tailwind CSS, and shadcn/ui) and a **Python + FastAPI** backend deployed as separate Vercel projects.

```mermaid
flowchart TB
    subgraph Client["Browser · React 19 + TypeScript (Vercel)"]
        UI["Workbench UI<br/>Briefing · Pipeline · Dossier · Corpus · Ontology"]
        API["API Client (frontend/src/lib/api.ts)<br/>VITE_API_BASE_URL"]
        Store["Local Storage<br/>History · Saved Leads · Corpus"]
        UI --> API
        UI --> Store
    end

    subgraph Backend["FastAPI Backend · Python 3.12 (Vercel)"]
        Main["main.py<br/>CORSMiddleware · Security Headers · REST & SSE"]
        Orch["orchestrator.py<br/>investigate_events()"]
        OA["research/openalex.py<br/>search_research()"]
        OR["providers/openrouter.py<br/>generate_discoveries()"]
        Critic["evaluation/critic.py<br/>evaluate_discoveries()"]
        Main --> Orch
        Orch --> OA
        Orch --> OR
        Orch --> Critic
    end

    subgraph External["External Services"]
        OpenAlex["OpenAlex Works API"]
        OpenRouter["OpenRouter Chat Completions"]
        Sentry["Sentry<br/>Traces · Spans · Errors"]
    end

    API -- "GET /api/status, /library/search<br/>POST /investigate/stream (SSE)" --> Main
    OA -- "HTTPS JSON (httpx)" --> OpenAlex
    OR -- "AsyncOpenAI" --> OpenRouter
    Critic -- "AsyncOpenAI" --> OpenRouter
    Main -. "FastApiIntegration" .-> Sentry
    Orch -. "Explicit Root & Child Spans" .-> Sentry
```

Communication between the frontend and backend uses `fetch` with a `ReadableStream` SSE parser on `POST /investigate/stream` (since native `EventSource` only supports `GET`). Each backend stage emits genuine SSE events (`started`, `stage`, `research`, `discoveries`, `evaluation`, `completed`) only after the corresponding operation finishes—no simulated progress bars or timer-based percentages.

---

## D. Why Sentry?

Traditional structured logs tell you *that* a request started and *that* it finished 19 seconds later. For an AI agent, that is not enough:

- **Logs flatten hierarchy.** An investigation isn't one flat function; it's a tree of an HTTP request, an OpenAlex search, a synthesis LLM call, and a critic LLM call.
- **SSE breaks naive request-scoped tracing.** Streaming responses can outlive the initial FastAPI route handler scope, which means child operations risk being orphaned or dropped if you rely solely on automatic web framework spans.
- **Cost and token visibility require per-call attribution.** Knowing that an endpoint "uses `gpt-4o-mini`" doesn't tell you whether the synthesis prompt or the critic prompt is consuming more input tokens or driving latency.

Tracing individual stages inside a unified waterfall solves all three problems.

---

## E. Instrumenting the AI Agent

In `backend/app/main.py`, Sentry is initialized at startup when `SENTRY_DSN` is configured, binding the environment, release (`serendipity@0.3.0`), and `FastApiIntegration`:

```python
if settings.sentry_dsn:
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        traces_sample_rate=1.0,
        environment=settings.app_env,
        release=f"serendipity@{VERSION}",
        integrations=[FastApiIntegration()],
    )
```

Inside `backend/app/orchestrator.py`, `investigate_events()` creates an explicit root span (`parent_span=None`) so the entire SSE investigation lifecycle has a guaranteed trace root even when streaming outlives the handler context:

```python
with sentry_sdk.start_span(
    name="Serendipity investigation",
    parent_span=None,
    attributes={"sentry.op": "serendipity.investigation"},
) as investigation_span:
    investigation_span.set_attribute("investigation.status", "running")
    investigation_span.set_attribute("provider.openalex", "openalex")
    investigation_span.set_attribute("research.limit", limit)
    investigation_span.set_attribute("question.length", len(question))
```

Under that root span, each stage opens a dedicated child span:

1. **`Search OpenAlex`** (`sentry.op = "research"`) — wraps `search_research()`, recording `research_count` and `stage.status` (`completed` or `empty`). Inside it, Sentry's HTTPX instrumentation captures the outbound request to `https://api.openalex.org/works`.
2. **`Generate discoveries`** (`sentry.op = "ai"`) — wraps `generate_discoveries()`, recording `provider.name` (`openrouter`), `provider.model`, `discoveries_count`, and `stage.status`. Inside it, `AsyncOpenAI` is automatically instrumented by Sentry's OpenAI integration as a nested `gen_ai.chat` span.
3. **`Evaluate discoveries`** (`sentry.op = "ai"`) — wraps `evaluate_discoveries()`, recording `provider.name`, `provider.model`, `stage.status`, and `evaluation.count`, also producing a nested `gen_ai.chat` span.

Both `openrouter.py` and `critic.py` also attach `sentry_sdk.set_context("ai_usage", ...)` with `prompt_tokens`, `completion_tokens`, and `total_tokens` when `response.usage` is returned, while keeping all API keys and raw secrets strictly on the backend.

> **[Screenshot Placeholder — Production Trace Waterfall]**
> *Insert redacted Sentry trace waterfall screenshot for Trace ID `de8ceecbabcd491ba25081bd05e2c55d` showing the `Serendipity investigation` root span and its 14 child spans.*

---

## F. Following a Real Production Investigation

Here are the verified measurements from a single observed production investigation in Sentry (**not** a synthetic benchmark or a claim about every request):

- **Trace ID:** `de8ceecbabcd491ba25081bd05e2c55d`
- **Environment:** `production`
- **Release:** `serendipity@0.3.0`
- **Runtime / Backend:** CPython 3.12.16 · FastAPI
- **Root HTTP request duration:** `19.35 s`
- **Investigation root span duration (`Serendipity investigation`):** `19.32 s`
- **Total spans:** `14` · **Issues:** `0`

| Stage / Span | Span Type / Op | Stage Duration | Nested Call Duration | Model / Service | Input Tokens | Output Tokens | Total Tokens | Cost | Outcome |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`Search OpenAlex`** | `research` | `565.05 ms` | `548.42 ms` (HTTP) | OpenAlex Works API | — | — | — | — | Completed |
| **`Generate discoveries`** | `ai` → `gen_ai.chat` | `10.25 s` | `10.20 s` | OpenRouter (`openai/gpt-4o-mini`) | ~2,000 | 865 | ~2,865 | `< $0.01` | 3 discoveries |
| **`Evaluate discoveries`** | `ai` → `gen_ai.chat` | `8.51 s` | `8.49 s` | OpenRouter (`openai/gpt-4o-mini`) | ~2,800 | 749 | ~3,549 | `< $0.01` | Completed |
| **Combined AI Usage** | 2 model calls | — | — | `openai/gpt-4o-mini` | ~4,800 | 1,614 | **~6,414** | **`< $0.02`** *(upper bound)* | — |

*Notes on measurement accuracy:*
- Parent-stage durations (`10.25 s`, `8.51 s`, `565.05 ms`) **include** their nested child spans (`10.20 s`, `8.49 s`, `548.42 ms`) plus small Python orchestration overhead (~50 ms, ~20 ms, ~16.6 ms). You never add parent and child durations together.
- Sentry displays token counts in rounded form in the trace UI, so input and total token counts are marked as approximate (`~2,000`, `~2,800`, `~6,414` combined).
- Because each model call displayed a per-call cost of `< $0.01`, the combined `< $0.02` figure is an upper bound based on the per-call display rather than an exact sum.

> **[Screenshot Placeholder — `Generate discoveries` & Nested `gen_ai.chat` Span]**
> *Insert redacted Sentry span screenshots for `Generate discoveries` (`10.25 s`) and its nested `gen_ai.chat` span (`10.20 s`, ~2,865 tokens, `< $0.01`).*

> **[Screenshot Placeholder — `Evaluate discoveries` & Nested `gen_ai.chat` Span]**
> *Insert redacted Sentry span screenshots for `Evaluate discoveries` (`8.51 s`) and its nested `gen_ai.chat` span (`8.49 s`, ~3,549 tokens, `< $0.01`).*

---

## G. What the Data Revealed

Inspecting this production trace immediately changed how I understood the system's performance profile:

1. **LLM inference dominates latency (>96% of total time).**
   The OpenAlex retrieval stage—including network round-trip and abstract reconstruction—took `565.05 ms` (`548.42 ms` in the external HTTP request). By contrast, `Generate discoveries` took `10.25 s` (`10.20 s` in `gen_ai.chat`) and `Evaluate discoveries` took `8.51 s` (`8.49 s` in `gen_ai.chat`). Optimizing OpenAlex HTTP parsing wouldn't meaningfully move the needle; almost all wall-clock time sits inside the two sequential LLM calls.
2. **Critic input tokens grow because context compounds.**
   `Evaluate discoveries` consumed roughly `2,800` input tokens compared to `~2,000` for `Generate discoveries` because the critic prompt receives both the original retrieved OpenAlex corpus *and* the 3 serialized hypotheses from the previous stage.
3. **Why `uname -p` appeared in the trace.**
   Among the 14 spans in the production trace, Sentry captured subprocess spans including `uname -p`. Checking the codebase confirmed that Serendipity never calls `uname` anywhere in `backend/app/`. That span is incidental CPython 3.12.16 / runtime environment inspection on Vercel's container captured by Sentry's subprocess instrumentation—not an agent tool call. Seeing it in the waterfall was still valuable: it taught me to distinguish runtime instrumentation noise from actual application I/O.
4. **Scope context vs. per-span telemetry.**
   Reading `openrouter.py` and `critic.py` alongside the trace highlighted a subtle detail: while `sentry_sdk.set_context("ai_usage", ...)` records usage on the active scope, the second call (`critical_evaluation`) overwrites the same `"ai_usage"` context key on the scope. The reason both stages still had clean, independent token and cost numbers in Sentry is that Sentry's automatic `gen_ai.chat` child spans track each `AsyncOpenAI` call individually.

---

## H. Deployment Challenges and Debugging

Getting Serendipity running locally was straightforward; getting a decoupled React + FastAPI SSE app healthy on Vercel required fixing four real deployment issues, each verified in the repository's commit history:

1. **FastAPI Entrypoint Discovery (`a91d63f`)**
   Vercel initially failed with `FASTAPI_ENTRYPOINT_NOT_FOUND` even though `backend/app/main.py` existed. Adding a root `pyproject.toml` with `[tool.vercel]` (`entrypoint = "backend.app.main:app"`) resolved entrypoint detection.
2. **Python Dependency Resolution (`abb1b71`)**
   Once the entrypoint was found, the deployed backend returned HTTP 500 with `ModuleNotFoundError: No module named 'sentry_sdk'`. Although `requirements.txt` listed `sentry-sdk[fastapi]`, Vercel's Python runtime prioritizes `pyproject.toml` when present at the repository root—and `pyproject.toml` didn't yet declare `[project].dependencies`. Moving the runtime dependencies into `pyproject.toml` fixed the build, verified in a clean Python 3.12.16 environment.
3. **Frontend-to-Backend Routing (`83214d3`)**
   Deploying the frontend and backend as separate Vercel projects broke relative `/investigate/stream` requests with 404s. I updated `frontend/src/lib/api.ts` with `apiUrl()` reading `VITE_API_BASE_URL` (stripping trailing slashes while keeping same-origin relative paths as the local Vite proxy fallback).
4. **CORS & Middleware Ordering (`cb7ec33`)**
   With cross-origin requests enabled, the browser blocked `GET /api/status` and `POST /investigate/stream` with missing `Access-Control-Allow-Origin` headers. Registering FastAPI's `CORSMiddleware` *after* the `@app.middleware("http")` `security_headers` handler made `CORSMiddleware` the outermost middleware—ensuring `OPTIONS` preflight requests, explicit allowed origins (`https://frontend-beta-seven-d8mahnzmd2.vercel.app` and `http://localhost:5173`), and even `422` validation error responses all include proper CORS headers without falling back to wildcard `*`.
5. **Production Sentry Environment**
   Configuring `APP_ENV=production` and `SENTRY_DSN` in the backend Vercel project ensured production traces are tagged `environment=production` and `release=serendipity@0.3.0`.

---

## I. Reliability and Failure Handling

An AI research agent shouldn't throw away real academic citations just because an LLM call fails or an API key is missing. Serendipity's orchestrator (`backend/app/orchestrator.py`) and integration tests (`backend/tests/test_api_integration.py`) enforce three safeguards:

- **Missing OpenRouter configuration:** `generate_discoveries()` checks `settings.openrouter_configured` and returns `{"status": "not_configured", "connections": [], "message": "AI provider configuration is required."}` rather than crashing.
- **Preserving literature on AI failure:** If `generate_discoveries()` raises an exception, `orchestrator.py` calls `sentry_sdk.capture_exception(error)`, emits a failed stage update, and preserves the retrieved OpenAlex `research` array in both the `discoveries` fallback message and the final `completed` payload.
- **Graceful critic degradation:** If synthesis produces zero connections or fails, `evaluate_discoveries()` is skipped cleanly (`status: "not_evaluated"`). If the critic itself raises an exception, `sentry_sdk.capture_exception(error)` captures it and the proposed hypotheses remain visible as unevaluated rather than disappearing.

All 9 backend integration tests in `backend/tests/test_api_integration.py` and 75 frontend unit/component tests across 8 test files (`vitest`) verify these behaviors.

---

## J. Lessons Learned

- **Explicit root spans are essential for SSE agents.** Don't assume web-framework auto-instrumentation will hold a transaction open for the full duration of a streaming generator.
- **Separate parent stage spans from `gen_ai.chat` spans.** Stage spans give you domain semantics (`Search OpenAlex`, `Generate discoveries`, `Evaluate discoveries`), while nested `gen_ai.chat` spans give you model, token, and cost telemetry.
- **Trace in production early.** Local tests with mocked providers won't show you real OpenRouter latency (`10.20 s` + `8.49 s`), container-level `uname -p` spans, or Vercel dependency-resolution quirks.
- **Honest evaluation beats confident output.** Separating synthesis from an adversarial critic—and flagging missing OpenAlex abstracts directly in the UI—makes the tool genuinely useful for research instead of another hallucination machine.

---

## K. Limitations and Future Improvements

- **Per-span token attributes:** Currently, `set_context("ai_usage", ...)` overwrites a single scope key across sequential stages. Writing token metadata directly onto each stage span (in addition to `gen_ai.chat`) would make stage-level exports even cleaner.
- **Sequential LLM latency:** Discovery generation and critical evaluation run sequentially (`~18.76 s` combined in the observed trace). Evaluating hypotheses individually in parallel—or streaming partial tokens—could reduce perceived wait time.
- **Missing abstracts in OpenAlex:** When retrieved works lack `abstract_inverted_index`, synthesis has less evidence to work with. Expanding retrieval fallback or filtering for works with abstracts could improve hypothesis quality.
- **Stronger prior-art verification:** The critic audits internal consistency against the retrieved corpus, not the entire scientific record; a dedicated prior-art search step remains a future improvement.
- **Frontend bundle splitting:** Vite currently emits a `>500 kB` chunk advisory; route-level lazy loading would trim initial bundle size.

---

## L. Try Serendipity

- **Live Application:** [https://frontend-beta-seven-d8mahnzmd2.vercel.app](https://frontend-beta-seven-d8mahnzmd2.vercel.app)
- **GitHub Repository:** [https://github.com/arcaenux/serendipity](https://github.com/arcaenux/serendipity)
- **Backend Health Endpoint:** [https://serendipity-6bma.vercel.app/health](https://serendipity-6bma.vercel.app/health)
- **DEV.to Challenge:** [https://dev.to/challenges/sentry-2026-12-02](https://dev.to/challenges/sentry-2026-12-02)

---

## M. Conclusion

Building Serendipity reinforced a simple engineering lesson: when an AI agent spans external APIs, multiple LLM calls, and streaming responses, **observability isn't an afterthought—it's how you know what your system is actually doing**.

Sentry tracing turned a black-box 19-second wait into an exact breakdown: 565 ms to retrieve academic literature, 10.20 s to synthesize three hypotheses, and 8.49 s to critically audit them—with zero unhandled errors and clear token and cost visibility. That clarity makes it possible to debug real production failures, keep retrieved evidence intact when models misbehave, and improve the agent based on measured behavior rather than guesswork.
