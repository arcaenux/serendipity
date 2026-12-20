import json

import sentry_sdk
from openai import AsyncOpenAI

from backend.app.config import settings
from backend.app.json_utils import parse_json_object


async def evaluate_discoveries(question: str, research: list, discoveries: dict):
    if discoveries.get("status") != "completed":
        return {
            "status": "not_evaluated",
            "reason": "AI discovery stage was not completed.",
        }

    if not settings.openrouter_configured:
        return {
            "status": "not_evaluated",
            "reason": "AI provider configuration is required.",
        }

    model = settings.effective_openrouter_model
    client = AsyncOpenAI(
        api_key=settings.openrouter_api_key,
        base_url="https://openrouter.ai/api/v1",
    )

    prompt = f"""
You are the critical evaluator for Serendipity.

Your job is to challenge proposed discoveries, not simply agree with them.

QUESTION:
{question}

RESEARCH:
{json.dumps(research, ensure_ascii=False, indent=2)}

PROPOSED CONNECTIONS:
{json.dumps(discoveries.get("connections", []), ensure_ascii=False, indent=2)}

Evaluate each connection.

Consider:
1. What evidence genuinely supports it?
2. What evidence contradicts it?
3. What assumptions are being made?
4. Is the connection already established in the literature?
5. What further research is needed?

IMPORTANT:
- Never invent publications or findings.
- Titles and citation counts alone are not proof.
- Missing abstracts mean evidence is insufficient.
- Do not claim novelty without sufficient prior-art investigation.
- Clearly distinguish speculation from established findings.
- Confidence is your qualitative judgement, not a statistical probability.

Return ONLY valid JSON:
{{
  "evaluations": [
    {{
      "hypothesis": "the exact hypothesis text from the proposed connection",
      "summary": "one sentence assessment",
      "strengths": [],
      "weaknesses": [],
      "contradictory_evidence": [],
      "existing_research": [],
      "confidence": "low | moderate | high",
      "confidence_rationale": "why this confidence level",
      "verdict": "supported | promising | needs_more_evidence | weak | contradicted | inconclusive",
      "next_steps": []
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
                    "content": "You are a rigorous and sceptical research evaluator.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
            max_tokens=2200,
        )

        content = response.choices[0].message.content

        if response.usage:
            sentry_sdk.set_context(
                "ai_usage",
                {
                    "stage": "critical_evaluation",
                    "prompt_tokens": response.usage.prompt_tokens,
                    "completion_tokens": response.usage.completion_tokens,
                    "total_tokens": response.usage.total_tokens,
                },
            )

        if not content:
            raise ValueError("Critic returned an empty response.")

        result = parse_json_object(content)

        evaluations = result.get("evaluations")
        if not isinstance(evaluations, list):
            raise ValueError("Invalid evaluation structure.")

        evaluations = [item for item in evaluations if isinstance(item, dict)]

        return {
            "status": "completed",
            "evaluations": evaluations,
            "model": model,
        }

    finally:
        await client.close()
