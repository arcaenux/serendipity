"""Helpers for parsing JSON returned by language models.

Models occasionally wrap JSON in Markdown fences or add a short preamble.
We never evaluate or execute the content; we only attempt to locate the
outermost JSON object and decode it.
"""

import json
import re


_FENCE_START = re.compile(r"^```(?:json)?\s*", re.IGNORECASE)
_FENCE_END = re.compile(r"\s*```$")


def parse_json_object(content: str) -> dict:
    if not content or not content.strip():
        raise ValueError("The language model returned an empty response.")

    text = content.strip()
    if text.startswith("```"):
        text = _FENCE_START.sub("", text)
        text = _FENCE_END.sub("", text)

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end <= start:
            raise ValueError("The language model did not return a JSON object.")
        try:
            data = json.loads(text[start : end + 1])
        except json.JSONDecodeError as error:
            raise ValueError("The language model returned malformed JSON.") from error

    if not isinstance(data, dict):
        raise ValueError("The language model returned an unexpected JSON structure.")

    return data
