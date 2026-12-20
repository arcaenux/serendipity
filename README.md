<p align="center">
  <img src="docs/images/serendipity-hero.jpg" alt="SERENDIPITY — An Engine for Unexpected Discovery" width="100%" />
</p>

<h1 align="center">SERENDIPITY</h1>

<p align="center">
  <strong>An Engine for Unexpected Discovery</strong><br />
  Evidence-grounded cross-disciplinary research intelligence powered by OpenAlex, OpenRouter, FastAPI, React, and Sentry.
</p>

<p align="center">
  <a href="https://frontend-beta-seven-d8mahnzmd2.vercel.app"><strong>Live App</strong></a>
  &nbsp;·&nbsp;
  <a href="https://serendipity-6bma.vercel.app/health"><strong>Backend Health</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/arcaenux/serendipity"><strong>GitHub</strong></a>
  &nbsp;·&nbsp;
  <a href="https://dev.to/challenges/sentry-2026-12-02">DEV.to Sentry Challenge</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.11%2B-1e2124?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" />
  <img src="https://img.shields.io/badge/FastAPI-0.168-2b5945?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-19-1e2124?style=flat-square&logo=react&logoColor=61dafb" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-7.0-1e2124?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Sentry-Observability-362d59?style=flat-square&logo=sentry&logoColor=white" alt="Sentry Observability" />
  <img src="https://img.shields.io/badge/Deployed-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Deployed on Vercel" />
</p>

---

## Application Preview

Serendipity is live at **[https://frontend-beta-seven-d8mahnzmd2.vercel.app](https://frontend-beta-seven-d8mahnzmd2.vercel.app)** (backed by FastAPI at **[https://serendipity-6bma.vercel.app](https://serendipity-6bma.vercel.app)**).

The interface is structured as a multi-view research intelligence workbench:

| View | Purpose |
| :--- | :--- |
| **`/0.1 Briefing` (Discover)** | Query terminal with character limits, OpenAlex work-limit selector, example prompts, and a dense registry table of recent investigations. |
| **`01 Pipeline` + Entity Inspector** | Interactive node-and-edge canvas (`Query` → `Corpus` → `Synthesis` → `Critic`) with zoom controls and a dynamic right-hand inspector for papers, hypotheses, and critic audits. |
| **`02 Dossier` (Research Reader)** | Split-pane intelligence brief pairing synthesized hypotheses and critic reviews (left) with cited OpenAlex literature and abstracts (right). |
| **`03 Corpus`** | Sortable/inspectable tabular view of retrieved OpenAlex works with authors, publication year, citation counts, and DOI/source links. |
| **`04 Ontology`** | Conservative evidence map displaying explicit title/DOI links between hypotheses and retrieved works—never inferred from keyword overlap. |

### `/0.1 Briefing` — Research Query Terminal
<p align="center">
  <img src="docs/images/application-home.png" alt="Serendipity Briefing and Query Input interface" width="100%" />
</p>
<p align="center"><em>Main research briefing workspace with OpenAlex connection status, query composer, example prompts, and corpus limit selector.</em></p>

### `01 Pipeline` — Connected Multi-Agent Canvas
<p align="center">
  <img src="docs/images/pipeline-canvas.png" alt="Serendipity interactive agent pipeline canvas" width="100%" />
</p>
<p align="center"><em>Completed investigation pipeline showing retrieved OpenAlex works (<code>DOC_01</code>–<code>DOC_04</code>), synthesis leads (<code>HYP_01</code>–<code>HYP_03</code>), and missing-abstract caveats.</em></p>

### `02 Dossier` — Intelligence Brief & Primary Corpus
<p align="center">
  <img src="docs/images/intelligence-dossier.png" alt="Serendipity split-pane intelligence dossier view" width="100%" />
</p>
<p align="center"><em>Split-pane intelligence dossier pairing synthesized hypotheses and critic confidence verdicts (left) with primary OpenAlex records and DOI links (right).</em></p>

---

## The Problem & Solution

### Why cross-disciplinary discovery is hard
Researchers rarely search outside their own terminology. Keyword search returns papers that already share vocabulary, while general-purpose AI chatbots frequently fabricate citations, blur established science with speculation, and agree uncritically with the user's premise.

### How Serendipity approaches it
Serendipity separates **retrieval**, **synthesis**, and **critique** into distinct, observable stages:

1. **Real literature first:** Queries the [OpenAlex Works API](https://openalex.org/) before any LLM call runs, reconstructing abstracts from OpenAlex inverted indexes.
2. **Evidence-constrained synthesis:** Prompts the AI investigator to propose up to three falsifiable cross-disciplinary hypotheses grounded strictly in the retrieved corpus—forbidding invented papers or novelty claims.
3. **Adversarial critique:** Sends the retrieved literature and proposed hypotheses to a separate critic pass that explicitly audits strengths, weaknesses, contradictory evidence, missing abstracts, and qualitative confidence.
4. **Honest failure reporting:** Every stage reports `waiting`, `in_progress`, `completed`, `skipped`, or `failed` via real Server-Sent Events (SSE) rather than simulated progress bars.

---

## Features

- **OpenAlex Literature Retrieval:** Fetches real academic works, authors, publication years, DOIs, citation counts, and reconstructs abstracts from `abstract_inverted_index`.
- **Cross-Disciplinary Hypothesis Generation:** Uses OpenRouter (`openai/gpt-4o-mini` by default, configurable via `OPENROUTER_MODEL`) to synthesize structured, testable hypotheses with explicit supporting evidence and limitations.
- **Critical Evaluation Pipeline:** Challenges each hypothesis with strengths, weaknesses, contradictory evidence, confidence ratings, verdicts, and recommended next steps.
- **Real-Time SSE Streaming:** Streams `started`, `stage`, `research`, `discoveries`, `evaluation`, and `completed` events over `POST /investigate/stream`.
- **Interactive Workbench UI:** Includes a zoomable pipeline canvas, dynamic entity inspector, split-pane intelligence dossier, corpus table, and conservative ontology map.
- **Local-First Workspace:** Stores investigation history, saved discoveries, saved papers, and preferences in browser `localStorage` with JSON export.
- **Sentry Observability:** Instruments FastAPI requests and long-lived SSE investigations with explicit root and child spans plus safe metadata attributes.

---

## How It Works

Each investigation moves through five backend-tracked stages in [`backend/app/orchestrator.py`](backend/app/orchestrator.py):

```mermaid
flowchart LR
    A["1. Question Analysis<br/>Validate prompt & limit"] --> B["2. Literature Exploration<br/>OpenAlex Works API"]
    B -->|Works retrieved| C["3. Cross-Disciplinary Synthesis<br/>OpenRouter Investigator"]
    B -->|0 works| F["Skip Synthesis & Critic<br/>Report insufficient research"]
    C -->|Connections found| D["4. Hypothesis Formulation<br/>Falsifiable claims & tests"]
    D --> E["5. Critical Evaluation<br/>OpenRouter Critic Audit"]
    E --> G["Dossier & Results<br/>SSE completed event"]
    C -->|Provider error| H["Preserve Literature<br/>Report stage failure"]
```

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser · React 19 + TypeScript (Vercel)"]
        UI["Workbench UI<br/>Discover · Pipeline · Dossier · Corpus · Ontology"]
        API["API Client (frontend/src/lib/api.ts)<br/>VITE_API_BASE_URL"]
        Store["Local Storage<br/>History · Saved Leads · Corpus"]
        UI --> API
        UI --> Store
    end

    subgraph Backend["FastAPI Backend · Python 3.11+ (Vercel)"]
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
        Sentry["Sentry<br/>Traces · Errors · Spans"]
    end

    API -- "GET /api/status, /library/search<br/>POST /investigate/stream (SSE)" --> Main
    OA -- "HTTPS JSON" --> OpenAlex
    OR -- "AsyncOpenAI" --> OpenRouter
    Critic -- "AsyncOpenAI" --> OpenRouter
    Main -. "FastApiIntegration" .-> Sentry
    Orch -. "Root & Child Spans" .-> Sentry
```

---

## Technology Stack

| Layer | Technologies & Packages |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Radix UI / shadcn/ui, Lucide React, React Router DOM 7, Sonner |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, HTTPX, Pydantic & Pydantic Settings, `python-dotenv`, `openai` (`AsyncOpenAI` for OpenRouter) |
| **Data & AI** | OpenAlex Works API (no key required), OpenRouter Chat Completions API |
| **Observability** | `sentry-sdk` (`FastApiIntegration`, custom investigation root/child spans) |
| **Testing** | `pytest` & `pytest-asyncio` (backend), `vitest`, `@testing-library/react`, `jsdom` (frontend) |
| **Hosting** | Vercel (separate frontend static build and FastAPI serverless function) |

---

## Sentry Observability

Production Sentry tracing (`environment=production`) has been verified end-to-end on the deployed backend (`https://serendipity-6bma.vercel.app`). Because SSE streaming responses can outlive a standard FastAPI request handler scope, [`backend/app/orchestrator.py`](backend/app/orchestrator.py) starts an explicit root span (`parent_span=None`) inside `investigate_events()` so every investigation produces a complete trace waterfall:

| Span Name | `sentry.op` | Key Telemetry Attributes |
| :--- | :--- | :--- |
| **`Serendipity investigation`** (Root) | `serendipity.investigation` | `investigation.status`, `provider.openalex`, `research.limit`, `question.length`, `research_count`, `discovery.status`, `discovery.count`, `evaluation.status`, `evaluation.count` |
| **`Search OpenAlex`** | `research` | `research_count`, `stage.status` (`completed` / `empty`) |
| **`Generate discoveries`** | `ai` | `provider.name` (`openrouter`), `provider.model`, `discoveries_count`, `stage.status` |
| **`Evaluate discoveries`** | `ai` | `provider.name` (`openrouter`), `provider.model`, `stage.status`, `evaluation.count` |

- **Exception capture:** Provider errors in discovery generation and critical evaluation are captured via `sentry_sdk.capture_exception(error)` without crashing the stream—retrieved OpenAlex literature is preserved and surfaced to the user.
- **Privacy & safety:** Only structural metadata (counts, lengths, status, model name) is attached to spans; API keys and user credentials are never sent to Sentry or the browser.
- **Why this helps:** Comparing span durations immediately highlights whether latency comes from OpenAlex retrieval, OpenRouter hypothesis synthesis, or critic evaluation, and pinpoints which stage failed in production.

---

## Getting Started

### Prerequisites
- **Python 3.11+** (tested on Python 3.12 and 3.14)
- **Node.js 20+** and `npm`
- An **OpenRouter API key** (optional for literature-only search; required for AI synthesis & critique)

### 1. Clone and configure environment

```powershell
git clone https://github.com/arcaenux/serendipity.git
cd serendipity
Copy-Item .env.example .env
```

Edit `.env` and set your `OPENROUTER_API_KEY` (and optional `SENTRY_DSN`).

### 2. Start the FastAPI backend (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\uvicorn.exe backend.app.main:app --port 8000
```

Verify the backend at [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health).

### 3. Start the React frontend (second terminal)

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api`, `/health`, `/library`, and `/investigate` requests to `http://127.0.0.1:8000`.

---

## Environment Variables

Defined in [`.env.example`](.env.example):

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `APP_NAME` | No | `Serendipity` | Application display name reported by `/api/status`. |
| `APP_ENV` | No | `development` | Environment tag passed to Sentry (`development`, `production`, etc.). |
| `OPENROUTER_API_KEY` | For AI stages | `""` | OpenRouter API key used by the backend only (never sent to the browser). |
| `OPENROUTER_MODEL` | No | `openai/gpt-4o-mini` | OpenRouter model ID for hypothesis generation and critic evaluation. |
| `SENTRY_DSN` | No | `""` | Sentry DSN for backend error and trace reporting. Leave blank to disable. |
| `VITE_API_BASE_URL` | For split deploy | `""` | Full origin URL of the FastAPI backend without a trailing slash (e.g. `https://your-backend.vercel.app`). Leave unset locally to use Vite's proxy. |

---

## Testing and Reliability

### Backend integration tests (`pytest`)

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -v
```

Covers status reporting without secret leakage, OpenAlex search, SSE event streaming, missing OpenRouter key handling, graceful AI failure preservation, and CORS/preflight/error-header behavior (**9 passed**).

### Frontend unit & component tests (`vitest`) and production build

```powershell
cd frontend
npm test
npm run build
```

Covers `api.ts` (including `VITE_API_BASE_URL` and SSE frame parsing), `store.ts`, `runner.ts`, `format.ts`, `validation.ts`, `Composer`, `ConnectionMap`, and `StageTracker` (**8 test files, 75 tests passed**), followed by `tsc -b && vite build`.

---

## Deployment Architecture

Serendipity is deployed as two separate Vercel projects from the same repository:

1. **Backend (`https://serendipity-6bma.vercel.app`)**
   - Root [`pyproject.toml`](pyproject.toml) defines `[project].dependencies` and `[tool.vercel]` (`entrypoint = "backend.app.main:app"`).
   - Environment variables configured in Vercel: `APP_ENV=production`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, and `SENTRY_DSN`.
   - `CORSMiddleware` in [`backend/app/main.py`](backend/app/main.py) explicitly allows `https://frontend-beta-seven-d8mahnzmd2.vercel.app` and local Vite dev origins for `GET`, `POST`, and `OPTIONS` (including error responses).
2. **Frontend (`https://frontend-beta-seven-d8mahnzmd2.vercel.app`)**
   - Root directory set to `frontend` with Vite build output (`dist/`).
   - Environment variable `VITE_API_BASE_URL=https://serendipity-6bma.vercel.app` baked into the production bundle.
3. **Automatic GitHub Deployments:** Pushes to `main` trigger automatic rebuilds on both Vercel projects.

---

## Limitations & Future Roadmap

### Current limitations
- **Missing abstracts in OpenAlex:** Some retrieved works lack abstracts in OpenAlex, which reduces the evidence available to synthesis and critique.
- **LLM dependency for AI stages:** Without `OPENROUTER_API_KEY`, literature retrieval works normally, while synthesis and evaluation report an unconfigured state.
- **Exploratory outputs:** Generated hypotheses are starting points for investigation, not proof of scientific validity or prior-art novelty.
- **Local-only persistence:** Investigations and saved leads are stored in browser `localStorage` without cross-device sync.
- **Bundle size advisory:** The Vite production build emits a >500 kB chunk advisory; route-level code splitting is not yet enabled.

### Roadmap
- Add route-level lazy loading in React to reduce initial JS bundle size.
- Support configurable Sentry trace sample rates via environment variables.
- Add end-to-end Playwright coverage for live SSE streaming and error recovery flows.

---

## Challenge

Built for the **[DEV.to Sentry Challenge](https://dev.to/challenges/sentry-2026-12-02)**, demonstrating end-to-end observability across a decoupled React + FastAPI SSE architecture—linking HTTP request handling, OpenAlex literature retrieval, and multi-stage OpenRouter AI calls inside unified, verified production Sentry traces.
