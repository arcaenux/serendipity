import pytest
from fastapi.testclient import TestClient

from backend.app import main, orchestrator
from backend.app.config import settings
from backend.app.providers.openrouter import generate_discoveries

client = TestClient(main.app)


def test_status_reports_provider_configuration_without_secrets():
    response = client.get("/api/status")
    assert response.status_code == 200
    payload = response.json()
    assert payload["services"]["openalex"]["configured"] is True
    assert "api_key" not in str(payload).lower()
    assert "secret" not in str(payload).lower()


def test_literature_search_returns_backend_work_records(monkeypatch):
    async def search(query: str, limit: int):
        assert query == "climate adaptation"
        assert limit == 3
        return [{"title": "A real provider response fixture", "year": 2024, "source": "https://openalex.org/W1"}]

    monkeypatch.setattr(main, "search_research", search)
    response = client.get("/library/search", params={"q": "climate adaptation", "limit": 3})
    assert response.status_code == 200
    assert response.json()["results"][0]["source"].startswith("https://openalex.org/")
    assert response.json()["count"] == 1


def test_stream_endpoint_forwards_orchestrator_events(monkeypatch):
    async def events(question: str, limit: int):
        assert question == "How does climate adaptation affect crops?"
        assert limit == 3
        yield {"type": "started", "question": question, "limit": limit, "stages": []}
        yield {"type": "research", "research": [], "count": 0}
        yield {"type": "completed", "result": {"question": question, "research": [], "research_count": 0, "discoveries": {"status": "insufficient_research", "connections": []}, "evaluation": {"status": "not_evaluated"}}}

    monkeypatch.setattr(main, "investigate_events", events)
    response = client.post("/investigate/stream", json={"question": "How does climate adaptation affect crops?", "limit": 3})
    assert response.status_code == 200
    assert "event: started" in response.text
    assert "event: research" in response.text
    assert "event: completed" in response.text


@pytest.mark.asyncio
async def test_missing_openrouter_key_returns_explicit_unconfigured_state(monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", "")
    result = await generate_discoveries("Research question", [{"title": "Retrieved work"}])
    assert result["status"] == "not_configured"
    assert result["connections"] == []
    assert "configuration" in result["message"].lower()


@pytest.mark.asyncio
async def test_openrouter_failure_preserves_research_and_reports_stage(monkeypatch):
    work = {"title": "OpenAlex retrieved work", "source": "https://openalex.org/W1"}

    async def search(question: str, limit: int):
        return [work]

    async def fail_generation(question: str, research: list):
        raise RuntimeError("Provider unavailable")

    monkeypatch.setattr(orchestrator, "search_research", search)
    monkeypatch.setattr(orchestrator, "generate_discoveries", fail_generation)
    events = [event async for event in orchestrator.investigate_events("A research question", 3)]
    research_event = next(event for event in events if event["type"] == "research")
    discovery_event = next(event for event in events if event["type"] == "discoveries")
    result = next(event["result"] for event in events if event["type"] == "completed")

    assert research_event["research"] == [work]
    assert discovery_event["discoveries"]["status"] == "error"
    assert result["research"] == [work]
    assert "still available" in discovery_event["discoveries"]["message"]
