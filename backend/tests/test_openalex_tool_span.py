import pytest

from backend.app.research import openalex


class _FakeSpan:
    def __init__(self, name: str, attributes: dict):
        self.name = name
        self.attributes = dict(attributes)

    def set_attribute(self, key: str, value):
        self.attributes[key] = value

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class _FakeResponse:
    def __init__(self, payload: dict):
        self._payload = payload

    def raise_for_status(self):
        return None

    def json(self):
        return self._payload


@pytest.mark.asyncio
async def test_search_research_creates_tool_span_with_attributes(monkeypatch):
    recorded_spans: list[_FakeSpan] = []

    def fake_start_span(*, name: str, attributes: dict | None = None, **kwargs):
        span = _FakeSpan(name=name, attributes=attributes or {})
        recorded_spans.append(span)
        return span

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def get(self, url, params=None):
            return _FakeResponse(
                {
                    "results": [
                        {
                            "id": "https://openalex.org/W123",
                            "title": "Sample Study",
                            "publication_year": 2024,
                            "doi": "https://doi.org/10.1000/sample",
                            "authorships": [{"author": {"display_name": "Ada Lovelace"}}],
                            "cited_by_count": 12,
                            "abstract_inverted_index": {"Hello": [0], "world": [1]},
                        }
                    ]
                }
            )

    monkeypatch.setattr(openalex.sentry_sdk, "start_span", fake_start_span)
    monkeypatch.setattr(openalex.httpx, "AsyncClient", _FakeAsyncClient)

    results = await openalex.search_research("circadian rhythms", limit=4)

    assert len(results) == 1
    assert results[0]["abstract"] == "Hello world"
    assert len(recorded_spans) == 1

    span = recorded_spans[0]
    assert span.name == "Tool: Search OpenAlex"
    assert span.attributes["sentry.op"] == "gen_ai.execute_tool"
    assert span.attributes["gen_ai.tool.name"] == "openalex_search"
    assert span.attributes["tool.name"] == "search_openalex"
    assert span.attributes["tool.limit"] == 4
    assert span.attributes["tool.result_count"] == 1
    assert span.attributes["tool.status"] == "completed"
