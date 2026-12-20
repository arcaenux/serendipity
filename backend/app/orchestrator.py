import time
from datetime import datetime, timezone

import sentry_sdk

from backend.app.research.openalex import search_research
from backend.app.providers.openrouter import generate_discoveries
from backend.app.evaluation.critic import evaluate_discoveries
from backend.app.config import settings


STAGE_DEFINITIONS = [
    {
        "id": "question",
        "label": "Question analysis",
        "description": "Prepare the research question for retrieval.",
    },
    {
        "id": "literature",
        "label": "Literature exploration",
        "description": "Retrieve academic works from OpenAlex.",
    },
    {
        "id": "synthesis",
        "label": "Cross-disciplinary synthesis",
        "description": "Look for non-obvious relationships across fields.",
    },
    {
        "id": "hypotheses",
        "label": "Hypothesis generation",
        "description": "Formulate testable hypotheses from the synthesis.",
    },
    {
        "id": "evaluation",
        "label": "Critical evaluation",
        "description": "Challenge the hypotheses against the evidence.",
    },
]


def _initial_stages():
    return [
        {**stage, "status": "waiting", "detail": ""}
        for stage in STAGE_DEFINITIONS
    ]


def _stage_event(stage):
    return {"type": "stage", "stage": stage}


async def investigate_events(question: str, limit: int = 8):
    """Yield genuine investigation events as each backend stage completes.

    No progress percentages are invented. An event is emitted only after the
    corresponding backend operation has actually produced a result.
    """

    started = time.perf_counter()
    started_at = datetime.now(timezone.utc).isoformat()
    stages = _initial_stages()

    yield {
        "type": "started",
        "question": question,
        "limit": limit,
        "started_at": started_at,
        "stages": stages,
    }

    # Streaming responses can outlive FastAPI's handler context. Start an
    # explicit transaction here so investigation spans always have a trace
    # root, even when the request integration has already ended its scope.
    with sentry_sdk.start_span(
        name="Serendipity investigation",
        parent_span=None,
        attributes={"sentry.op": "serendipity.investigation"},
    ) as investigation_span:
        investigation_span.set_attribute("investigation.status", "running")
        investigation_span.set_attribute("provider.openalex", "openalex")
        investigation_span.set_attribute("research.limit", limit)
        investigation_span.set_attribute("question.length", len(question))

        stages[0]["status"] = "completed"
        stages[0]["detail"] = (
            f"Question accepted · {limit} OpenAlex works requested"
        )
        yield _stage_event(stages[0])

        stages[1]["status"] = "in_progress"
        yield _stage_event(stages[1])

        with sentry_sdk.start_span(
            name="Search OpenAlex",
            attributes={"sentry.op": "research"},
        ) as span:
            research = await search_research(question, limit=limit)
            span.set_attribute("research_count", len(research))
            span.set_attribute("stage.status", "completed" if research else "empty")

        stages[1]["status"] = "completed" if research else "failed"
        stages[1]["detail"] = (
            f"{len(research)} works retrieved from OpenAlex"
            if research
            else "No matching works were retrieved from OpenAlex"
        )
        yield {"type": "research", "research": research, "count": len(research)}
        yield _stage_event(stages[1])

        warnings = []
        missing_abstracts = sum(1 for work in research if not work.get("abstract"))
        if missing_abstracts:
            warnings.append(
                f"{missing_abstracts} of {len(research)} retrieved works have no "
                "abstract, so the evidence base is incomplete."
            )

        if not research:
            discoveries = {
                "status": "insufficient_research",
                "connections": [],
                "message": (
                    "OpenAlex returned no works for this question, so "
                    "cross-disciplinary synthesis was not attempted."
                ),
            }
            evaluation = {
                "status": "not_evaluated",
                "reason": "There were no hypotheses to evaluate.",
            }
            stages[2]["status"] = "failed"
            stages[2]["detail"] = "Synthesis skipped: no literature was retrieved"
            stages[3]["status"] = "failed"
            stages[3]["detail"] = "No hypotheses were formulated"
            stages[4]["status"] = "skipped"
            stages[4]["detail"] = "Nothing to evaluate"
            yield {"type": "discoveries", "discoveries": discoveries}
            yield _stage_event(stages[2])
            yield _stage_event(stages[3])
            yield {"type": "evaluation", "evaluation": evaluation}
            yield _stage_event(stages[4])
            warnings.append(discoveries["message"])
        else:
            stages[2]["status"] = "in_progress"
            yield _stage_event(stages[2])

            with sentry_sdk.start_span(
                name="Generate discoveries",
                attributes={"sentry.op": "ai"},
            ) as span:
                span.set_attribute("provider.name", "openrouter")
                span.set_attribute("provider.model", settings.effective_openrouter_model if settings.openrouter_configured else "unconfigured")
                try:
                    discoveries = await generate_discoveries(
                        question=question,
                        research=research,
                    )
                except Exception as error:
                    sentry_sdk.capture_exception(error)
                    discoveries = {
                        "status": "error",
                        "connections": [],
                        "message": (
                            "The AI provider could not complete the synthesis "
                            "stage. Retrieved literature is still available."
                        ),
                    }
                span.set_attribute(
                    "discoveries_count",
                    len(discoveries.get("connections", [])),
                )
                span.set_attribute("stage.status", discoveries.get("status", "unknown"))

            yield {"type": "discoveries", "discoveries": discoveries}

            connections = discoveries.get("connections", [])
            if discoveries.get("status") == "completed":
                stages[2]["status"] = "completed"
                stages[2]["detail"] = (
                    f"{len(connections)} cross-disciplinary connections proposed"
                    if connections
                    else "No defensible connections were identified"
                )
                stages[3]["status"] = "completed"
                stages[3]["detail"] = (
                    f"{len(connections)} testable hypotheses formulated"
                    if connections
                    else "No hypotheses were proposed"
                )
            else:
                stages[2]["status"] = "failed"
                stages[2]["detail"] = discoveries.get(
                    "message", "The synthesis stage did not complete"
                )
                stages[3]["status"] = "failed"
                stages[3]["detail"] = "No hypotheses were formulated"
                warnings.append(discoveries.get("message", "Synthesis failed."))

            yield _stage_event(stages[2])
            yield _stage_event(stages[3])

            if connections and discoveries.get("status") == "completed":
                stages[4]["status"] = "in_progress"
                yield _stage_event(stages[4])

                with sentry_sdk.start_span(
                    name="Evaluate discoveries",
                    attributes={"sentry.op": "ai"},
                ) as evaluation_span:
                    evaluation_span.set_attribute("provider.name", "openrouter")
                    evaluation_span.set_attribute("provider.model", discoveries.get("model", "unknown"))
                    try:
                        evaluation = await evaluate_discoveries(
                            question=question,
                            research=research,
                            discoveries=discoveries,
                        )
                    except Exception as error:
                        sentry_sdk.capture_exception(error)
                        evaluation = {
                            "status": "error",
                            "reason": (
                                "The critical evaluation could not be completed. "
                                "The proposed hypotheses remain unevaluated."
                            ),
                        }
                    evaluation_span.set_attribute("stage.status", evaluation.get("status", "unknown"))
                    evaluation_span.set_attribute("evaluation.count", len(evaluation.get("evaluations", [])))

                yield {"type": "evaluation", "evaluation": evaluation}

                if evaluation.get("status") == "completed":
                    stages[4]["status"] = "completed"
                    stages[4]["detail"] = (
                        f"{len(evaluation.get('evaluations', []))} hypotheses evaluated"
                    )
                else:
                    stages[4]["status"] = "failed"
                    stages[4]["detail"] = evaluation.get(
                        "reason", "Evaluation did not complete"
                    )
                    warnings.append(
                        evaluation.get("reason", "Evaluation did not complete.")
                    )
                yield _stage_event(stages[4])
            else:
                evaluation = {
                    "status": "not_evaluated",
                    "reason": "There were no hypotheses to evaluate.",
                }
                stages[4]["status"] = "skipped"
                stages[4]["detail"] = "Nothing to evaluate"
                yield {"type": "evaluation", "evaluation": evaluation}
                yield _stage_event(stages[4])

        investigation_span.set_attribute("research_count", len(research))
        investigation_span.set_attribute("discovery.status", discoveries.get("status", "unknown"))
        investigation_span.set_attribute("discovery.count", len(discoveries.get("connections", [])))
        investigation_span.set_attribute("evaluation.status", evaluation.get("status", "unknown"))
        investigation_span.set_attribute("evaluation.count", len(evaluation.get("evaluations", [])))
        investigation_span.set_attribute("investigation.status", "completed")

    result = {
        "question": question,
        "research_count": len(research),
        "research": research,
        "discoveries": discoveries,
        "evaluation": evaluation,
        "status": "completed",
        "warnings": warnings,
        "started_at": started_at,
        "duration_ms": round((time.perf_counter() - started) * 1000),
    }

    yield {"type": "completed", "result": result}


async def investigate(question: str, limit: int = 8):
    result = None

    async for event in investigate_events(question, limit=limit):
        if event["type"] == "completed":
            result = event["result"]

    if result is None:
        raise RuntimeError("The investigation did not produce a result.")

    return result
