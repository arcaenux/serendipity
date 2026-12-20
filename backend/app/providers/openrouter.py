import json

import sentry_sdk
from openai import AsyncOpenAI

from backend.app.config import settings
from backend.app.json_utils import parse_json_object


def _client() -> AsyncOpenAI:
    return AsyncOpenAI(
        api_key=settings.openrouter_api_key,
        base_url="https://openrouter.ai/api/v1",
    )


async def generate_discoveries(question: str, research: list):
    if not settings.openrouter_configured:
        return {
            "status": "not_configured",
            "connections": [],
            "message": "AI provider configuration is required.",
        }

    model = settings.effective_openrouter_model
    client = _client()

    prompt = f"""
You are Serendipity, a careful cross-disciplinary research investigator.

Research question:
{question}

Retrieved academic literature (OpenAlex):
{json.dumps(research, ensure_ascii=False, indent=2)}

Identify up to three potentially meaningful cross-disciplinary connections.

For each connection provide:
- title: a short, specific name for the proposed connection
- hypothesis: one falsifiable statement
- explanation: how the connection works and why it is not trivial
- disciplines: array of 2-4 academic disciplines involved
- supporting_evidence: array of strings, each tied to a retrieved work
- why_interesting: why this connection could matter if it holds
- limitations: array of strings
- how_to_test: a concrete study, experiment or analysis that could test it

Rules:
- Do not invent research papers, authors, findings or citations.
- Only use evidence from the retrieved literature above.
- Titles and citation counts alone are not proof.
- If the retrieved literature does not support a connection, say so.
- Clearly distinguish established knowledge from speculation.
- Do not claim novelty. A prior-art search has not been completed.

Return ONLY valid JSON in exactly this structure:
{{
  "connections": [
    {{
      "title": "...",
      "hypothesis": "...",
      "explanation": "...",
      "disciplines": ["..."],
      "supporting_evidence": ["..."],
      "why_interesting": "...",
      "limitations": ["..."],
      "how_to_test": "..."
    }}
  ]
}}
"""

    try:
        response = await client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are a rigorous scientific research assistant. "
                        "Return only valid JSON. Never fabricate sources."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.5,
            max_tokens=2200,
        )

        content = response.choices[0].message.content

        if response.usage:
            sentry_sdk.set_context(
                "ai_usage",
                {
                    "stage": "discovery_generation",
                    "prompt_tokens": response.usage.prompt_tokens,
                    "completion_tokens": response.usage.completion_tokens,
                    "total_tokens": response.usage.total_tokens,
                },
            )

        if not content:
            raise ValueError("AI returned an empty response.")

        result = parse_json_object(content)

        connections = result.get("connections")
        if not isinstance(connections, list):
            raise ValueError("AI returned an invalid discovery structure.")

        connections = [item for item in connections if isinstance(item, dict)]

        return {
            "status": "completed",
            "connections": connections,
            "model": model,
        }

    finally:
        await client.close()
