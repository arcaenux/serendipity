# Serendipity

Evidence-grounded interdisciplinary research investigations using OpenAlex and OpenRouter, with critical evaluation.

Serendipity takes a research question through academic literature retrieval, cross-disciplinary hypothesis generation, and critical review. OpenAlex provides the literature; OpenRouter powers discovery generation and evaluation when configured. Hypotheses are exploratory and should be checked against their cited primary sources.

## Purpose

Research questions rarely respect disciplinary boundaries. Serendipity helps researchers, students, and analysts surface non-obvious connections across academic literature—grounded in real OpenAlex works rather than unverified summaries—and subjects every generated hypothesis to structured adversarial critique.

## Features

- Search OpenAlex works and reconstruct available abstracts.
- Stream investigation stages and real backend results to the React interface via SSE.
- Visualize the multi-agent pipeline as an interactive node canvas with an entity inspector, split-pane intelligence dossier, corpus table, and ontology map.
- Generate evidence-linked, testable hypotheses with OpenRouter.
- Critically assess hypotheses for supporting evidence, gaps, limitations, and next steps.
- Keep investigation history, saved papers, and saved leads in browser storage.
- Send backend errors and sampled investigation traces to Sentry when configured.

## Architecture

```text
React + TypeScript (Vite)
        │ same-origin API requests / SSE
        ▼
FastAPI backend ── OpenAlex Works API
        ├────────── OpenRouter chat completions
        └────────── Sentry errors and traces
```

The frontend is in `frontend/src`. The backend is in `backend/app`, with provider integrations, the investigation orchestrator, and critic evaluation in separate modules. Backend integration tests are in `backend/tests`; frontend unit and component tests live alongside source files.

## Technology stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Radix UI / shadcn/ui, Lucide icons, React Router
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic Settings, HTTPX
- **Data & AI Providers:** OpenAlex Works API (literature retrieval), OpenRouter Chat Completions API (hypothesis generation and critic evaluation)
- **Observability:** Sentry SDK (`sentry-sdk`)
- **Testing:** `pytest` (backend integration), `vitest` + Testing Library + `jsdom` (frontend unit/component)

## Requirements

- Python 3.11 or newer (the project has been exercised locally with Python 3.14).
- Node.js compatible with the installed Vite version.
- An OpenRouter API key for discovery generation and critic evaluation. OpenAlex search does not require a key.
- Sentry DSN is optional.

## Configuration

Copy `.env.example` to `.env` in the repository root and fill in credentials:

```dotenv
APP_NAME=Serendipity
APP_ENV=development
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openai/gpt-4o-mini
SENTRY_DSN=
```

`.env` is ignored by Git. Provider keys are read by FastAPI and are not sent to the browser. Leave `SENTRY_DSN` empty to disable telemetry.

## Run locally

From the repository root, start the backend:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal, start the frontend:

```powershell
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open <http://127.0.0.1:5173>. Vite proxies API and SSE requests to FastAPI on port 8000. To serve the production frontend from FastAPI instead, build it first with `npm run build` in `frontend`, then run Uvicorn without the Vite server.

## Checks

Frontend tests and production build:

```powershell
cd frontend
npm test
npm run build
```

Backend integration tests (from repository root):

```powershell
python -m pytest backend/tests -q
```

## Sentry

Set `SENTRY_DSN` in the backend environment. FastAPI instrumentation and an explicit investigation root span capture sampled traces. Investigation spans include OpenAlex retrieval, discovery generation, and critical evaluation when hypotheses are available. The configured sample rate is currently 100%; choose a lower rate for high-volume production traffic. Dashboard trace visibility must be confirmed in the target Sentry project.

## Limitations

- OpenRouter credentials are required for generated hypotheses and critic evaluations. Without them, literature remains available and AI stages report their unconfigured state.
- OpenAlex works can have missing abstracts, which reduces the evidence available to the AI stages.
- Generated hypotheses are not proof of novelty or scientific validity. Prior-art review and independent verification remain necessary.
- The production bundle currently emits a chunk-size advisory; route-level code splitting may be considered if measured load performance warrants it.

## Screenshots

Screenshots can be added here once approved for publication.

## Future development

- Verify production traces in the Sentry project dashboard.
- Add browser-level coverage for provider-offline and unconfigured states.
- Consider route-level lazy loading after measuring initial-load performance.
