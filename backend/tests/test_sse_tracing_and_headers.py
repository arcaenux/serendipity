import pytest
import sentry_sdk
from fastapi.testclient import TestClient
from sentry_sdk.integrations.fastapi import FastApiIntegration

from backend.app import main, orchestrator


def test_security_headers_preserved_on_api_and_docs():
    client = TestClient(main.app)

    status_resp = client.get("/api/status")
    assert status_resp.status_code == 200
    assert status_resp.headers["x-content-type-options"] == "nosniff"
    assert status_resp.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert status_resp.headers["x-frame-options"] == "DENY"
    assert "default-src 'self'" in status_resp.headers["content-security-policy"]

    docs_resp = client.get("/docs")
    assert docs_resp.status_code == 200
    assert docs_resp.headers["x-content-type-options"] == "nosniff"
    assert "content-security-policy" not in docs_resp.headers


def test_sse_stream_nests_investigation_and_evaluation_under_http_span(monkeypatch):
    spans_seen: list[dict] = []

    class CaptureTransport(sentry_sdk.transport.Transport):
        def capture_envelope(self, envelope):
            for item in envelope:
                if item.headers.get("type") == "span":
                    spans_seen.extend(item.payload.json.get("items", []))

    sentry_sdk.init(
        dsn="https://example@example.ingest.sentry.io/1",
        traces_sample_rate=1.0,
        integrations=[FastApiIntegration()],
        transport=CaptureTransport(),
    )

    try:
        async def fake_search(question: str, limit: int = 8):
            return [{"title": "Paper 1", "abstract": "Evidence abstract"}]

        async def fake_generate(question: str, research: list):
            return {
                "status": "completed",
                "connections": [{"title": "H1", "hypothesis": "Testable claim"}],
                "model": "openai/gpt-4o-mini",
            }

        async def fake_evaluate(question: str, research: list, discoveries: dict):
            return {
                "status": "completed",
                "evaluations": [{"hypothesis": "Testable claim", "verdict": "promising"}],
                "model": "openai/gpt-4o-mini",
            }

        monkeypatch.setattr(orchestrator, "search_research", fake_search)
        monkeypatch.setattr(orchestrator, "generate_discoveries", fake_generate)
        monkeypatch.setattr(orchestrator, "evaluate_discoveries", fake_evaluate)

        client = TestClient(main.app)
        resp = client.post(
            "/investigate/stream",
            json={"question": "How do circadian rhythms affect creativity?", "limit": 4},
        )
        assert resp.status_code == 200
        assert resp.headers["x-content-type-options"] == "nosniff"
        assert "event: evaluation" in resp.text
        assert "event: completed" in resp.text

        sentry_sdk.flush()

        by_name = {s.get("name"): s for s in spans_seen}
        http_span = by_name["/investigate/stream"]
        inv_span = by_name["Serendipity investigation"]
        eval_span = by_name["Evaluate discoveries"]

        assert http_span["is_segment"] is True
        assert inv_span["is_segment"] is False
        assert inv_span["parent_span_id"] == http_span["span_id"]
        assert eval_span["parent_span_id"] == inv_span["span_id"]
    finally:
        sentry_sdk.init(dsn="")
