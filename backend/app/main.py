
import json
from pathlib import Path

import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from starlette.datastructures import MutableHeaders

from backend.app.config import settings
from backend.app.orchestrator import investigate, investigate_events
from backend.app.research.openalex import check_openalex, search_research


VERSION = "0.3.0"
FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"
FRONTEND_DIST = FRONTEND_DIR / "dist"


# ---------------------------------------------------------
# Sentry configuration
# ---------------------------------------------------------

if settings.sentry_dsn:
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        traces_sample_rate=1.0,
        environment=settings.app_env,
        release=f"serendipity@{VERSION}",
        integrations=[FastApiIntegration()],
    )


# ---------------------------------------------------------
# Application
# ---------------------------------------------------------

app = FastAPI(
    title="Serendipity",
    description="An engine for unexpected discovery.",
    version=VERSION,
)


# ---------------------------------------------------------
# Security headers middleware
# ---------------------------------------------------------

class SecurityHeadersMiddleware:
    def __init__(self, asgi_app):
        self.asgi_app = asgi_app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.asgi_app(scope, receive, send)
            return

        path = scope.get("path", "")

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)

                headers["X-Content-Type-Options"] = "nosniff"
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
                headers["X-Frame-Options"] = "DENY"

                if not (
                    path.startswith("/docs")
                    or path.startswith("/redoc")
                    or path.startswith("/openapi")
                ):
                    headers["Content-Security-Policy"] = (
                        "default-src 'self'; "
                        "img-src 'self' data:; "
                        "style-src 'self' 'unsafe-inline'; "
                        "font-src 'self'; "
                        "script-src 'self'; "
                        "connect-src 'self'; "
                        "base-uri 'none'; "
                        "form-action 'self'"
                    )

            await send(message)

        await self.asgi_app(scope, receive, send_with_headers)


app.add_middleware(SecurityHeadersMiddleware)


# ---------------------------------------------------------
# CORS configuration
# ---------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://frontend-beta-seven-d8mahnzmd2.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


# ---------------------------------------------------------
# Request validation
# ---------------------------------------------------------

class InvestigationRequest(BaseModel):
    question: str = Field(min_length=5, max_length=500)
    limit: int = Field(default=8, ge=3, le=12)


# ---------------------------------------------------------
# API routes
# ---------------------------------------------------------

@app.get("/api")
async def api_root():
    return {
        "name": "Serendipity",
        "status": "operational",
        "version": VERSION,
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.get("/api/status")
async def status():
    return {
        "name": "Serendipity",
        "version": VERSION,
        "environment": settings.app_env,
        "services": {
            "openalex": {
                "name": "OpenAlex",
                "configured": True,
                "requires_key": False,
            },
            "openrouter": {
                "name": "OpenRouter",
                "configured": settings.openrouter_configured,
                "model": (
                    settings.effective_openrouter_model
                    if settings.openrouter_configured
                    else None
                ),
            },
            "sentry": {
                "name": "Sentry",
                "configured": bool(settings.sentry_dsn),
            },
        },
        "limits": {
            "question_min": 5,
            "question_max": 500,
            "limit_min": 3,
            "limit_max": 12,
        },
    }


@app.get("/api/sources/check")
async def source_check():
    try:
        result = await check_openalex()
        return {"service": "OpenAlex", **result}

    except Exception as error:
        sentry_sdk.capture_exception(error)

        raise HTTPException(
            status_code=503,
            detail="OpenAlex could not be reached from the backend.",
        )


@app.get("/library/search")
async def library_search(
    q: str = Query(min_length=2, max_length=300),
    limit: int = Query(default=8, ge=1, le=20),
):
    try:
        results = await search_research(q, limit=limit)

    except Exception as error:
        sentry_sdk.capture_exception(error)

        raise HTTPException(
            status_code=502,
            detail="The literature service could not complete this search.",
        )

    return {
        "query": q,
        "count": len(results),
        "results": results,
    }


@app.post("/investigate")
async def start_investigation(request: InvestigationRequest):
    try:
        return await investigate(
            request.question,
            limit=request.limit,
        )

    except Exception as error:
        sentry_sdk.capture_exception(error)

        raise HTTPException(
            status_code=502,
            detail="The research service could not complete your request.",
        )


# ---------------------------------------------------------
# Streaming investigation with complete Sentry span
# ---------------------------------------------------------

@app.post("/investigate/stream")
async def stream_investigation(request: InvestigationRequest):

    async def event_stream():

        # Keep this span active throughout the complete stream.
        with sentry_sdk.start_span(
            name="Serendipity streaming investigation",
            attributes={
                "sentry.op": "serendipity.investigation.stream",
                "investigation.question_length": len(request.question),
                "investigation.limit": request.limit,
            },
        ) as stream_span:

            try:
                async for event in investigate_events(
                    request.question,
                    limit=request.limit,
                ):
                    payload = json.dumps(
                        event,
                        ensure_ascii=False,
                    )

                    yield (
                        f"event: {event['type']}\n"
                        f"data: {payload}\n\n"
                    )

                stream_span.set_attribute(
                    "investigation.stream.status",
                    "completed",
                )

            except Exception as error:
                stream_span.set_attribute(
                    "investigation.stream.status",
                    "error",
                )

                sentry_sdk.capture_exception(error)

                payload = json.dumps(
                    {
                        "type": "error",
                        "message": (
                            "The research service could not complete this "
                            "investigation. Please try again."
                        ),
                    },
                    ensure_ascii=False,
                )

                yield f"event: error\ndata: {payload}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ---------------------------------------------------------
# Frontend serving and SPA fallback
# ---------------------------------------------------------

@app.get("/{full_path:path}", include_in_schema=False)
async def frontend(full_path: str):
    """
    Serve the built React application, with SPA fallback for client routes.

    API routes are registered before this catch-all, so unknown /api/*
    paths return JSON 404 responses instead of index.html.
    """

    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(
            status_code=404,
            detail="Not Found",
        )

    dist_root = FRONTEND_DIST.resolve()

    if not FRONTEND_DIST.is_dir():
        raise HTTPException(
            status_code=503,
            detail=(
                "Frontend build not found. "
                "Run `npm run build` in the frontend directory."
            ),
        )

    if full_path:
        candidate = (dist_root / full_path).resolve()

        try:
            candidate.relative_to(dist_root)

        except ValueError:
            raise HTTPException(
                status_code=404,
                detail="Not Found",
            )

        if candidate.is_file():
            return FileResponse(candidate)

    index_file = FRONTEND_DIST / "index.html"

    if not index_file.is_file():
        raise HTTPException(
            status_code=503,
            detail=(
                "Frontend build is incomplete: "
                "dist/index.html is missing."
            ),
        )

    if "." in Path(full_path).name:
        raise HTTPException(
            status_code=404,
            detail="Not Found",
        )

    return FileResponse(index_file)
