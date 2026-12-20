import time

import httpx
import sentry_sdk


OPENALEX_URL = "https://api.openalex.org/works"
MAX_RESULTS = 20


def reconstruct_abstract(index):
    if not index:
        return ""

    words = {}

    for word, positions in index.items():
        for position in positions:
            words[position] = word

    return " ".join(words[i] for i in sorted(words))


async def search_research(query: str, limit: int = 8):
    limit = max(1, min(int(limit), MAX_RESULTS))

    params = {
        "search": query,
        "per-page": limit,
        "select": (
            "id,title,publication_year,doi,"
            "authorships,cited_by_count,abstract_inverted_index"
        ),
    }

    with sentry_sdk.start_span(
        name="Tool: Search OpenAlex",
        attributes={
            "sentry.op": "gen_ai.execute_tool",
            "gen_ai.tool.name": "openalex_search",
            "tool.name": "search_openalex",
            "tool.limit": limit,
        },
    ) as span:
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                response = await client.get(OPENALEX_URL, params=params)
                response.raise_for_status()

            data = response.json()
            results = []

            for work in data.get("results", []):
                authors = [
                    author.get("author", {}).get("display_name")
                    for author in work.get("authorships", [])
                    if author.get("author", {}).get("display_name")
                ]

                results.append(
                    {
                        "title": work.get("title") or "Untitled work",
                        "year": work.get("publication_year"),
                        "doi": work.get("doi"),
                        "authors": authors[:5],
                        "citations": work.get("cited_by_count", 0) or 0,
                        "abstract": reconstruct_abstract(work.get("abstract_inverted_index")),
                        "source": work.get("id"),
                    }
                )

            span.set_attribute("tool.result_count", len(results))
            span.set_attribute("tool.status", "completed" if results else "empty")
            return results
        except Exception:
            span.set_attribute("tool.status", "error")
            raise


async def check_openalex():
    started = time.perf_counter()
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get(
            OPENALEX_URL,
            params={
                "search": "interdisciplinary research",
                "per-page": 1,
                "select": "id,title",
            },
        )
        response.raise_for_status()
    return {
        "status": "reachable",
        "latency_ms": round((time.perf_counter() - started) * 1000),
    }
