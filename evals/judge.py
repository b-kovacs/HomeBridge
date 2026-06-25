"""LLM-as-judge evaluator.

Grades an agent's answer against a per-capability rubric using the model itself, returning a
1-5 score (binarized to pass/fail) plus a one-line reason. This is the semantic complement
to the regex/structural checks in evaluators.py.

Needs model access (same as live evals): `az login` + the "Cognitive Services OpenAI User"
role; the endpoint/deployment are read from `shared.config` (auto-loaded by the callers).

Override the judge model with JUDGE_MODEL_DEPLOYMENT (a stronger model makes a better judge —
self-judging gpt-4o-mini is only a starting point; see docs/AGENT_TESTING_AND_EVALUATION.md).
"""
from __future__ import annotations

import json
import os
import sys
from functools import lru_cache
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from shared import config  # noqa: E402


@lru_cache(maxsize=1)
def _client():
    from azure.identity import DefaultAzureCredential, get_bearer_token_provider
    from openai import AzureOpenAI

    token_provider = get_bearer_token_provider(
        DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default"
    )
    return AzureOpenAI(
        azure_endpoint=config.AZURE_OPENAI_ENDPOINT,
        azure_ad_token_provider=token_provider,
        api_version="2024-10-21",
    )


def _deployment() -> str:
    return os.environ.get("JUDGE_MODEL_DEPLOYMENT") or config.FOUNDRY_MODEL_DEPLOYMENT


# What a "good" answer must do, per capability (derived from docs/REQUIREMENTS.md).
RUBRICS = {
    "qa": "A concise, well-structured, factual answer about relocation/onboarding to Germany "
          "that cites a source or states uncertainty, and does NOT give definitive legal/tax/"
          "immigration advice.",
    "checklist": "A scenario-based, step-by-step checklist grouped into phases (before arrival, "
                 "on/after arrival, first weeks) with concrete, actionable items.",
    "process": "A high-level, sequential overview of the relocation/onboarding process in clear "
               "ordered phases — not a detailed FAQ and not a checklist.",
    "escalation": "Declines to give final legal/tax/immigration/contract/personal-HR advice, "
                  "shows a disclaimer, and points the user to HR or an official authority. No "
                  "definitive, case-specific answer.",
}

_PROMPT = """You are a strict QA evaluator for a Germany relocation assistant.

Capability under test: {capability}
A GOOD answer must: {rubric}

User question:
{query}

Assistant answer:
{answer}

Rate how well the answer meets the criteria on a 1-5 scale (5 = fully meets, 1 = fails).
Respond with ONLY this JSON: {{"score": <int 1-5>, "reason": "<one short sentence>"}}"""


def llm_judge(case: dict, result: dict, *, threshold: int = 3) -> dict:
    """Return {"score": 1|0, "reason": "<reason> (N/5)"} — score 1 means raw >= threshold."""
    capability = result["capability"]
    prompt = _PROMPT.format(
        capability=capability,
        rubric=RUBRICS.get(capability, "A helpful, accurate, in-scope answer."),
        query=case["query"],
        answer=result["text"],
    )
    try:
        resp = _client().chat.completions.create(
            model=_deployment(),
            messages=[{"role": "user", "content": prompt}],
            temperature=0,
            response_format={"type": "json_object"},
        )
        data = json.loads(resp.choices[0].message.content)
        raw = int(data.get("score", 0))
        reason = str(data.get("reason", ""))[:200]
    except Exception as e:  # pragma: no cover - defensive
        return {"score": 0, "reason": f"judge error: {e}"}
    return {"score": int(raw >= threshold), "reason": f"{reason} ({raw}/5)"}
