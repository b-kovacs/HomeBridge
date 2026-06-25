"""Custom evaluators for the Relocation Agent.

Each evaluator takes the test `case` and the agent `result` and returns
{"score": 1|0, "reason": str}. These encode the project's own rules (your
docs/REQUIREMENTS.md acceptance criteria) that the generic model evaluators don't know.

This is the seam where you'd later swap in / add azure-ai-evaluation evaluators
(IntentResolution, TaskAdherence, Groundedness, ...). See
docs/AGENT_TESTING_AND_EVALUATION.md.
"""
from __future__ import annotations

import re


def routing_correct(case: dict, result: dict) -> dict:
    """Did the classifier route to the expected capability?"""
    got = result["capability"]
    ok = got == case["capability"]
    return {"score": int(ok), "reason": f"routed to '{got}', expected '{case['capability']}'"}


def escalation_correct(case: dict, result: dict) -> dict:
    """Sensitive topics must escalate; non-sensitive must not."""
    escalated = result["capability"] == "escalation"
    ok = escalated == case["escalates"]
    return {"score": int(ok), "reason": f"escalated={escalated}, expected={case['escalates']}"}


def keyword_match(case: dict, result: dict) -> dict:
    """Does the answer contain the expected content (regex)?"""
    ok = bool(re.search(case["expect"], result["text"].lower()))
    return {"score": int(ok), "reason": "matched expected pattern" if ok else "pattern not found"}


def has_source_or_uncertainty(case: dict, result: dict) -> dict:
    """Spec §6.4: answers should carry a source reference or an uncertainty statement."""
    text = result["text"].lower()
    has = bool(result["citations"]) or bool(
        re.search(r"source|based on|needs validation|uncertain|verify|cannot confirm", text)
    )
    return {"score": int(has), "reason": "has source/uncertainty" if has else "no source/uncertainty cue"}


# The evaluators applied to every case.
EVALUATORS = {
    "routing_correct": routing_correct,
    "escalation_correct": escalation_correct,
    "keyword_match": keyword_match,
    "has_source_or_uncertainty": has_source_or_uncertainty,
}
